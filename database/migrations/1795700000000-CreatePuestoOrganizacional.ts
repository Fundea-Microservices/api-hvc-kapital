import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Estructura y Puestos Organizacionales (`config.PuestoOrganizacional`).
 *
 * Decisiones de etapa (D5):
 * - Esquema `config`, igual que el resto de catálogos y configuración.
 * - PK `uniqueidentifier` (no `varchar(36)`), coherente con
 *   `config.CatalogoOpciones.id`, que es el destino de las tres FKs de catálogo.
 * - Todas las FKs usan ON DELETE / ON UPDATE NO ACTION para no introducir
 *   rutas de cascada múltiple ni ciclos en SQL Server.
 * - `codigo` es único solo entre los registros vivos (índice filtrado por
 *   `deleted_at IS NULL`), de modo que un código puede reutilizarse después de
 *   un borrado lógico.
 *
 * Idempotente (IF OBJECT_ID / sys.indexes / sys.foreign_keys / sys.check_constraints).
 */
export class CreatePuestoOrganizacional1795700000000
  implements MigrationInterface
{
  name = 'CreatePuestoOrganizacional1795700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Esquema ────────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF SCHEMA_ID('config') IS NULL
        EXEC('CREATE SCHEMA [config]');
    `);

    // ── Tabla ──────────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[PuestoOrganizacional]', 'U') IS NULL
      CREATE TABLE [config].[PuestoOrganizacional] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [codigo] varchar(20) NOT NULL,
        [nombre] nvarchar(150) NOT NULL,
        [areaId] uniqueidentifier NOT NULL,
        [nivelJerarquicoId] uniqueidentifier NOT NULL,
        [tipoLineaId] uniqueidentifier NOT NULL,
        [puestoSuperiorId] uniqueidentifier NULL,
        [puestoSuplenteId] uniqueidentifier NULL,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_config_PuestoOrganizacional] PRIMARY KEY ([id]),
        CONSTRAINT [CK_PuestoOrganizacional_NoAutoSuperior]
          CHECK ([puestoSuperiorId] IS NULL OR [puestoSuperiorId] <> [id]),
        CONSTRAINT [CK_PuestoOrganizacional_NoAutoSuplente]
          CHECK ([puestoSuplenteId] IS NULL OR [puestoSuplenteId] <> [id])
      );
    `);

    // ── Índice único filtrado de código ────────────────────────────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_PuestoOrganizacional_codigo'
          AND object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      CREATE UNIQUE INDEX [UQ_PuestoOrganizacional_codigo]
        ON [config].[PuestoOrganizacional] ([codigo])
        WHERE [deleted_at] IS NULL;
    `);

    // ── Índices de consulta ────────────────────────────────────────────────
    const indices: Array<{ nombre: string; columna: string }> = [
      { nombre: 'IX_PuestoOrganizacional_areaId', columna: 'areaId' },
      {
        nombre: 'IX_PuestoOrganizacional_nivelJerarquicoId',
        columna: 'nivelJerarquicoId',
      },
      {
        nombre: 'IX_PuestoOrganizacional_tipoLineaId',
        columna: 'tipoLineaId',
      },
      {
        nombre: 'IX_PuestoOrganizacional_puestoSuperiorId',
        columna: 'puestoSuperiorId',
      },
      {
        nombre: 'IX_PuestoOrganizacional_puestoSuplenteId',
        columna: 'puestoSuplenteId',
      },
      { nombre: 'IX_PuestoOrganizacional_activo', columna: 'activo' },
    ];

    for (const indice of indices) {
      await queryRunner.query(`
        IF NOT EXISTS (
          SELECT 1 FROM sys.indexes
          WHERE name = '${indice.nombre}'
            AND object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
        )
        CREATE INDEX [${indice.nombre}]
          ON [config].[PuestoOrganizacional] ([${indice.columna}]);
      `);
    }

    // ── Llaves foráneas (todas NO ACTION) ──────────────────────────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_PuestoOrganizacional_Area'
          AND parent_object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      ALTER TABLE [config].[PuestoOrganizacional]
        ADD CONSTRAINT [FK_PuestoOrganizacional_Area]
        FOREIGN KEY ([areaId])
        REFERENCES [config].[CatalogoOpciones] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_PuestoOrganizacional_NivelJerarquico'
          AND parent_object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      ALTER TABLE [config].[PuestoOrganizacional]
        ADD CONSTRAINT [FK_PuestoOrganizacional_NivelJerarquico]
        FOREIGN KEY ([nivelJerarquicoId])
        REFERENCES [config].[CatalogoOpciones] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_PuestoOrganizacional_TipoLinea'
          AND parent_object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      ALTER TABLE [config].[PuestoOrganizacional]
        ADD CONSTRAINT [FK_PuestoOrganizacional_TipoLinea]
        FOREIGN KEY ([tipoLineaId])
        REFERENCES [config].[CatalogoOpciones] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_PuestoOrganizacional_PuestoSuperior'
          AND parent_object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      ALTER TABLE [config].[PuestoOrganizacional]
        ADD CONSTRAINT [FK_PuestoOrganizacional_PuestoSuperior]
        FOREIGN KEY ([puestoSuperiorId])
        REFERENCES [config].[PuestoOrganizacional] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_PuestoOrganizacional_PuestoSuplente'
          AND parent_object_id = OBJECT_ID('[config].[PuestoOrganizacional]')
      )
      ALTER TABLE [config].[PuestoOrganizacional]
        ADD CONSTRAINT [FK_PuestoOrganizacional_PuestoSuplente]
        FOREIGN KEY ([puestoSuplenteId])
        REFERENCES [config].[PuestoOrganizacional] ([id])
        ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF OBJECT_ID('[config].[PuestoOrganizacional]', 'U') IS NOT NULL
        DROP TABLE [config].[PuestoOrganizacional];
    `);
  }
}
