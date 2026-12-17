import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Usuario:
 * - Repunta `auth.Usuario.puestoId` de `auth.Puesto` (módulo obsoleto) a
 *   `config.PuestoOrganizacional`.
 * - Agrega los campos de perfil laboral y ubicación (todos opcionales).
 * - Elimina `auth.Puesto`, su módulo/menú/permisos/pantalla UI y accesos.
 *
 * Idempotente (IF EXISTS / IF COL_LENGTH / sys.foreign_keys / sys.indexes).
 */
export class UserPuestoOrganizacionalAndCatalogFields1796000000000
  implements MigrationInterface
{
  name = 'UserPuestoOrganizacionalAndCatalogFields1796000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Quitar cualquier FK de Usuario.puestoId hacia auth.Puesto ──────────
    await queryRunner.query(`
      DECLARE @fk sysname;
      SELECT @fk = fk.name
      FROM sys.foreign_keys fk
      JOIN sys.foreign_key_columns fkc ON fk.object_id = fkc.constraint_object_id
      WHERE fk.parent_object_id = OBJECT_ID('[auth].[Usuario]')
        AND COL_NAME(fkc.parent_object_id, fkc.parent_column_id) = 'puestoId'
        AND fk.referenced_object_id = OBJECT_ID('[auth].[Puesto]');
      IF @fk IS NOT NULL
        EXEC('ALTER TABLE [auth].[Usuario] DROP CONSTRAINT [' + @fk + ']');
    `);

    // Los puestos existentes pertenecían a auth.Puesto (obsoleto): se dejan NULL.
    await queryRunner.query(`
      UPDATE [auth].[Usuario]
      SET [puestoId] = NULL
      WHERE [puestoId] IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM [config].[PuestoOrganizacional] po
          WHERE po.[id] = [auth].[Usuario].[puestoId]
        );
    `);

    // ── Nueva FK de puestoId hacia config.PuestoOrganizacional ─────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Usuario_PuestoOrganizacional'
          AND parent_object_id = OBJECT_ID('[auth].[Usuario]')
      )
      ALTER TABLE [auth].[Usuario]
        ADD CONSTRAINT [FK_Usuario_PuestoOrganizacional]
        FOREIGN KEY ([puestoId])
        REFERENCES [config].[PuestoOrganizacional] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── Columnas nuevas (todas opcionales) ─────────────────────────────────
    const columnas: Array<{ nombre: string; definicion: string }> = [
      { nombre: 'sexoId', definicion: 'uniqueidentifier NULL' },
      {
        nombre: 'identificacionTributaria',
        definicion: 'nvarchar(30) NULL',
      },
      { nombre: 'fechaNacimiento', definicion: 'date NULL' },
      { nombre: 'direccion', definicion: 'nvarchar(255) NULL' },
      { nombre: 'codigoEmpleado', definicion: 'varchar(50) NULL' },
      { nombre: 'areaId', definicion: 'uniqueidentifier NULL' },
      { nombre: 'fechaIngreso', definicion: 'date NULL' },
      { nombre: 'paisId', definicion: 'uniqueidentifier NULL' },
      { nombre: 'departamentoId', definicion: 'uniqueidentifier NULL' },
      { nombre: 'municipioId', definicion: 'uniqueidentifier NULL' },
    ];

    for (const columna of columnas) {
      await queryRunner.query(`
        IF COL_LENGTH('[auth].[Usuario]', '${columna.nombre}') IS NULL
          ALTER TABLE [auth].[Usuario] ADD [${columna.nombre}] ${columna.definicion};
      `);
    }

    // ── FKs de los campos de catálogo hacia config.CatalogoOpciones ────────
    const fksCatalogo: Array<{ nombre: string; columna: string }> = [
      { nombre: 'FK_Usuario_Sexo', columna: 'sexoId' },
      { nombre: 'FK_Usuario_Area', columna: 'areaId' },
      { nombre: 'FK_Usuario_Pais', columna: 'paisId' },
      { nombre: 'FK_Usuario_Departamento', columna: 'departamentoId' },
      { nombre: 'FK_Usuario_Municipio', columna: 'municipioId' },
    ];

    for (const fk of fksCatalogo) {
      await queryRunner.query(`
        IF NOT EXISTS (
          SELECT 1 FROM sys.foreign_keys
          WHERE name = '${fk.nombre}'
            AND parent_object_id = OBJECT_ID('[auth].[Usuario]')
        )
        ALTER TABLE [auth].[Usuario]
          ADD CONSTRAINT [${fk.nombre}]
          FOREIGN KEY ([${fk.columna}])
          REFERENCES [config].[CatalogoOpciones] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
      `);
    }

    // ── Limpieza del módulo obsoleto de Puestos normales ───────────────────
    // UI (pantalla CONFIG_PUESTOS y sus hijos)
    await queryRunner.query(`
      DECLARE @pantallaId uniqueidentifier;
      SELECT @pantallaId = [id] FROM [ui].[UiPantalla] WHERE [codigo] = 'CONFIG_PUESTOS';
      IF @pantallaId IS NOT NULL
      BEGIN
        DELETE FROM [ui].[UiTablaColumna]
        WHERE [cuerpoId] IN (SELECT [id] FROM [ui].[UiCuerpo] WHERE [pantallaId] = @pantallaId);
        DELETE FROM [ui].[UiCuerpo] WHERE [pantallaId] = @pantallaId;
        DELETE FROM [ui].[UiBoton] WHERE [pantallaId] = @pantallaId;
        DELETE FROM [ui].[UiFiltro] WHERE [pantallaId] = @pantallaId;
        DELETE FROM [ui].[UiPantalla] WHERE [id] = @pantallaId;
      END
      DELETE FROM [ui].[UiAccion]
      WHERE [codigo] IN ('ABRIR_PUESTO', 'EDITAR_PUESTO', 'ELIMINAR_PUESTO')
         OR [endpoint] LIKE '%auth/puestos%';
      UPDATE [ui].[UiVersionConfig]
        SET [version] = [version] + 1, [updated_at] = getdate()
        WHERE [id] = 1;
    `);

    // Menú, accesos y permisos de Puestos normales
    await queryRunner.query(`
      DELETE FROM [auth].[Acceso]
      WHERE [menuId] IN (
        SELECT [id] FROM [auth].[Menu] WHERE [pathWeb] = '/config/puestos'
      );
      DELETE FROM [auth].[Menu] WHERE [pathWeb] = '/config/puestos';

      UPDATE [ui].[UiBoton]
        SET [permisoId] = NULL
        WHERE [permisoId] IN (SELECT [id] FROM [auth].[Permiso] WHERE [codigo] LIKE 'PUESTO_%');
      UPDATE [ui].[UiCuerpo]
        SET [permisoId] = NULL
        WHERE [permisoId] IN (SELECT [id] FROM [auth].[Permiso] WHERE [codigo] LIKE 'PUESTO_%');
      UPDATE [ui].[UiTablaColumna]
        SET [permisoId] = NULL
        WHERE [permisoId] IN (SELECT [id] FROM [auth].[Permiso] WHERE [codigo] LIKE 'PUESTO_%');

      DELETE FROM [auth].[Permiso_Usuario]
      WHERE [permisoId] IN (SELECT [id] FROM [auth].[Permiso] WHERE [codigo] LIKE 'PUESTO_%');
      DELETE FROM [auth].[Permiso_Rol]
      WHERE [permisoId] IN (SELECT [id] FROM [auth].[Permiso] WHERE [codigo] LIKE 'PUESTO_%');
      -- No se borran filas con historial en Bitacora_Autorizacion: se inactivan.
      UPDATE [auth].[Permiso] SET [activo] = 0 WHERE [codigo] LIKE 'PUESTO_%';
    `);

    // ── Eliminar tabla obsoleta auth.Puesto ────────────────────────────────
    await queryRunner.query(`
      DECLARE @fk sysname;
      DECLARE fk_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT fk.name FROM sys.foreign_keys fk
        WHERE fk.referenced_object_id = OBJECT_ID('[auth].[Puesto]');
      OPEN fk_cursor;
      FETCH NEXT FROM fk_cursor INTO @fk;
      WHILE @@FETCH_STATUS = 0
      BEGIN
        DECLARE @parent sysname, @table sysname;
        SELECT @parent = OBJECT_NAME(fk.parent_object_id)
        FROM sys.foreign_keys fk WHERE fk.name = @fk;
        EXEC('ALTER TABLE [auth].[' + @parent + '] DROP CONSTRAINT [' + @fk + ']');
        FETCH NEXT FROM fk_cursor INTO @fk;
      END
      CLOSE fk_cursor;
      DEALLOCATE fk_cursor;
      IF OBJECT_ID('[auth].[Puesto]', 'U') IS NOT NULL
        DROP TABLE [auth].[Puesto];
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Recrear auth.Puesto (sin datos)
    await queryRunner.query(`
      IF OBJECT_ID('[auth].[Puesto]', 'U') IS NULL
      CREATE TABLE [auth].[Puesto] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [nombre] nvarchar(150) NOT NULL,
        [activo] bit NOT NULL DEFAULT 1,
        CONSTRAINT [PK_auth_Puesto] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Usuario_PuestoOrganizacional'
          AND parent_object_id = OBJECT_ID('[auth].[Usuario]')
      )
      ALTER TABLE [auth].[Usuario] DROP CONSTRAINT [FK_Usuario_PuestoOrganizacional];
    `);

    await queryRunner.query(`
      UPDATE [auth].[Usuario] SET [puestoId] = NULL WHERE [puestoId] IS NOT NULL;
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'user_puesto'
          AND parent_object_id = OBJECT_ID('[auth].[Usuario]')
      )
      ALTER TABLE [auth].[Usuario]
        ADD CONSTRAINT [user_puesto]
        FOREIGN KEY ([puestoId]) REFERENCES [auth].[Puesto] ([id]);
    `);

    for (const nombre of [
      'FK_Usuario_Sexo',
      'FK_Usuario_Area',
      'FK_Usuario_Pais',
      'FK_Usuario_Departamento',
      'FK_Usuario_Municipio',
    ]) {
      await queryRunner.query(`
        IF EXISTS (
          SELECT 1 FROM sys.foreign_keys
          WHERE name = '${nombre}'
            AND parent_object_id = OBJECT_ID('[auth].[Usuario]')
        )
        ALTER TABLE [auth].[Usuario] DROP CONSTRAINT [${nombre}];
      `);
    }

    for (const columna of [
      'sexoId',
      'identificacionTributaria',
      'fechaNacimiento',
      'direccion',
      'codigoEmpleado',
      'areaId',
      'fechaIngreso',
      'paisId',
      'departamentoId',
      'municipioId',
    ]) {
      await queryRunner.query(`
        IF COL_LENGTH('[auth].[Usuario]', '${columna}') IS NOT NULL
          ALTER TABLE [auth].[Usuario] DROP COLUMN [${columna}];
      `);
    }
  }
}
