import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Jerarquía estructural de `auth.Menu`.
 *
 * - `parentMenuId`: FK recursiva nullable (NULL = menú principal).
 * - `orden`: posición estructural dentro del padre.
 *
 * Backfill determinista (decisión D2: la precedencia se toma de la
 * configuración actual, sin rediseñar la jerarquía por rol):
 *   1. El padre de cada menú es el `Acceso.mainMenuId` con más votos entre los
 *      roles que lo tienen asignado (solo accesos vivos y distintos de sí mismo).
 *   2. Desempate: rol administrador primero, luego `MIN(ordenMenu)` y por UUID.
 *   3. Menús sin accesos (huérfanos) conservan `parentMenuId = NULL` y quedan
 *      como principales.
 *   4. `orden = MIN(Acceso.ordenMenu)` de la rama; 0 si no tiene accesos.
 *   5. Se rompen ciclos de dos niveles (`A -> B -> A`) dejando el hijo en raíz.
 *
 * `pathWeb` se normaliza a la nomenclatura usada por los submenús
 * (`/config/estructura-organizacional`): sin espacios, sin barras duplicadas,
 * con barra inicial y sin barra final. No se modifican mayúsculas.
 *
 * Idempotente (COL_LENGTH / sys.indexes / sys.foreign_keys).
 */
export class AddMenuHierarchy1795800001000 implements MigrationInterface {
  name = 'AddMenuHierarchy1795800001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Columnas ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF COL_LENGTH('[auth].[Menu]', 'parentMenuId') IS NULL
        ALTER TABLE [auth].[Menu]
          ADD [parentMenuId] uniqueidentifier NULL;
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[Menu]', 'orden') IS NULL
        ALTER TABLE [auth].[Menu]
          ADD [orden] int NOT NULL
          CONSTRAINT [DF_Menu_orden] DEFAULT 0;
    `);

    // ── Backfill de parentMenuId (precedencia por votos) ───────────────────
    await queryRunner.query(`
      ;WITH Votos AS (
        SELECT
          a.[menuId],
          a.[mainMenuId],
          COUNT(*) AS [votos],
          MAX(CASE WHEN r.[esAdmin] = 1 THEN 1 ELSE 0 END) AS [rolAdmin],
          MIN(a.[ordenMenu]) AS [primerOrden]
        FROM [auth].[Acceso] a
        INNER JOIN [auth].[Rol] r ON r.[id] = a.[rolId]
        WHERE a.[deleted_at] IS NULL
          AND a.[mainMenuId] IS NOT NULL
          AND a.[mainMenuId] <> a.[menuId]
          AND EXISTS (SELECT 1 FROM [auth].[Menu] mm WHERE mm.[id] = a.[mainMenuId])
        GROUP BY a.[menuId], a.[mainMenuId]
      ),
      Ranking AS (
        SELECT
          [menuId],
          [mainMenuId],
          ROW_NUMBER() OVER (
            PARTITION BY [menuId]
            ORDER BY [votos] DESC, [rolAdmin] DESC, [primerOrden] ASC, [mainMenuId] ASC
          ) AS [rn]
        FROM Votos
      )
      UPDATE m
        SET m.[parentMenuId] = x.[mainMenuId]
      FROM [auth].[Menu] m
      INNER JOIN Ranking x ON x.[menuId] = m.[id] AND x.[rn] = 1;
    `);

    // ── Backfill de orden ──────────────────────────────────────────────────
    await queryRunner.query(`
      ;WITH OrdenRama AS (
        SELECT [menuId], MIN([ordenMenu]) AS [orden]
        FROM [auth].[Acceso]
        WHERE [deleted_at] IS NULL
        GROUP BY [menuId]
      )
      UPDATE m
        SET m.[orden] = ISNULL(o.[orden], 0)
      FROM [auth].[Menu] m
      LEFT JOIN OrdenRama o ON o.[menuId] = m.[id];
    `);

    // ── Ruptura de ciclos de dos niveles ───────────────────────────────────
    await queryRunner.query(`
      UPDATE m
        SET m.[parentMenuId] = NULL
      FROM [auth].[Menu] m
      INNER JOIN [auth].[Menu] p ON p.[id] = m.[parentMenuId]
      WHERE p.[parentMenuId] = m.[id];
    `);

    // ── Normalización de pathWeb ───────────────────────────────────────────
    const menus: Array<{ id: string; pathWeb: string | null }> =
      await queryRunner.query(
        `SELECT [id], [pathWeb] FROM [auth].[Menu] WHERE [pathWeb] IS NOT NULL;`,
      );

    for (const menu of menus) {
      const normalizado = this.normalizarPathWeb(menu.pathWeb);
      if (normalizado !== menu.pathWeb) {
        await queryRunner.query(
          `UPDATE [auth].[Menu] SET [pathWeb] = @0 WHERE [id] = @1;`,
          [normalizado, menu.id],
        );
      }
    }

    // ── Índice y FK recursiva ──────────────────────────────────────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Menu_parentMenuId'
          AND object_id = OBJECT_ID('[auth].[Menu]')
      )
      CREATE INDEX [IX_Menu_parentMenuId]
        ON [auth].[Menu] ([parentMenuId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Menu_ParentMenu'
          AND parent_object_id = OBJECT_ID('[auth].[Menu]')
      )
      ALTER TABLE [auth].[Menu]
        ADD CONSTRAINT [FK_Menu_ParentMenu]
        FOREIGN KEY ([parentMenuId])
        REFERENCES [auth].[Menu] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Menu_ParentMenu'
          AND parent_object_id = OBJECT_ID('[auth].[Menu]')
      )
      ALTER TABLE [auth].[Menu] DROP CONSTRAINT [FK_Menu_ParentMenu];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Menu_parentMenuId'
          AND object_id = OBJECT_ID('[auth].[Menu]')
      )
      DROP INDEX [IX_Menu_parentMenuId] ON [auth].[Menu];
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[Menu]', 'parentMenuId') IS NOT NULL
        ALTER TABLE [auth].[Menu] DROP COLUMN [parentMenuId];
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[Menu]', 'orden') IS NOT NULL
        ALTER TABLE [auth].[Menu] DROP COLUMN [orden];
    `);
  }

  /** Aplica la nomenclatura de rutas web usada por los submenús. */
  private normalizarPathWeb(valor: string | null): string | null {
    if (valor === null || valor === undefined) return null;

    let ruta = valor.trim();
    if (ruta === '') return null;

    ruta = ruta.replace(/\/{2,}/g, '/');
    if (!ruta.startsWith('/')) ruta = `/${ruta}`;
    if (ruta.length > 1 && ruta.endsWith('/')) ruta = ruta.replace(/\/+$/, '');

    return ruta === '' ? '/' : ruta;
  }
}
