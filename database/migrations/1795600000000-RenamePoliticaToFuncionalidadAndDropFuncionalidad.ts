import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Unifica la jerarquía de configuración en una sola tabla `config.Funcionalidad`.
 *
 * La migración 179550 creó `config.Funcionalidad` (contenedor de catálogos)
 * además de `config.Politica` (parámetros `Config`). Este cambio:
 *
 *   1. Copia los registros de `config.Funcionalidad` a `config.Politica`
 *      conservando sus UUID, de modo que `Catalogo.funcionalidadId` sigue
 *      siendo válido.
 *   2. Elimina `config.Funcionalidad`.
 *   3. Renombra `config.Politica` → `config.Funcionalidad` (tabla, PK,
 *      índices y FKs).
 *   4. Renombra `auth.config.politicaId` → `auth.config.funcionalidadId`.
 *   5. Reapunta `Catalogo.funcionalidadId` a la nueva `config.Funcionalidad`.
 *
 * Todas las operaciones están protegidas para poder ejecutarse sobre bases
 * que ya tienen el esquema anterior.
 */
export class RenamePoliticaToFuncionalidadAndDropFuncionalidad1795600000000
  implements MigrationInterface
{
  name =
    'RenamePoliticaToFuncionalidadAndDropFuncionalidad1795600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── 1. La FK de catálogos apunta a la tabla que se va a eliminar ───────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Catalogo_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[config].[Catalogo]')
      )
        ALTER TABLE [config].[Catalogo] DROP CONSTRAINT [FK_Catalogo_Funcionalidad];
    `);

    // ── 2. Fusionar los registros de la Funcionalidad de catálogos ─────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Politica]', 'U') IS NOT NULL
        INSERT INTO [config].[Politica]
          ([id], [moduloId], [codigo], [nombre], [descripcion], [orden], [activo], [created_at], [updated_at], [deleted_at])
        SELECT
          f.[id], f.[moduloId], f.[codigo], f.[nombre], f.[descripcion], f.[orden], f.[activo], f.[created_at], f.[updated_at], f.[deleted_at]
        FROM [config].[Funcionalidad] f
        WHERE NOT EXISTS (SELECT 1 FROM [config].[Politica] p WHERE p.[id] = f.[id])
          AND NOT EXISTS (
            SELECT 1 FROM [config].[Politica] q
            WHERE q.[codigo] = f.[codigo] AND q.[deleted_at] IS NULL
          );
    `);

    // ── 3. Eliminar la tabla Funcionalidad de catálogos ─────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NOT NULL
        DROP TABLE [config].[Funcionalidad];
    `);

    // ── 4. Renombrar Politica → Funcionalidad ──────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Politica]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Funcionalidad]', 'U') IS NULL
        EXEC sp_rename N'config.Politica', N'Funcionalidad';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.key_constraints
        WHERE name = 'PK_config_Politica'
          AND parent_object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        EXEC sp_rename N'config.PK_config_Politica', N'PK_config_Funcionalidad', N'OBJECT';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Politica_codigo'
          AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        EXEC sp_rename N'config.Funcionalidad.UQ_Politica_codigo', N'UQ_Funcionalidad_codigo', N'INDEX';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Politica_moduloId'
          AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        EXEC sp_rename N'config.Funcionalidad.IX_Politica_moduloId', N'IX_Funcionalidad_moduloId', N'INDEX';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Politica_Modulo'
          AND parent_object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        EXEC sp_rename N'config.FK_Politica_Modulo', N'FK_Funcionalidad_Modulo', N'OBJECT';
    `);

    // ── 5. auth.config.politicaId → auth.config.funcionalidadId ────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_Politica'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config] DROP CONSTRAINT [FK_Config_Politica];
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[config]', 'politicaId') IS NOT NULL
         AND COL_LENGTH('[auth].[config]', 'funcionalidadId') IS NULL
        EXEC sp_rename N'auth.config.politicaId', N'funcionalidadId', N'COLUMN';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Config_politicaId'
          AND object_id = OBJECT_ID('[auth].[config]')
      )
        EXEC sp_rename N'auth.config.IX_Config_politicaId', N'IX_Config_funcionalidadId', N'INDEX';
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Config_funcionalidadId'
          AND object_id = OBJECT_ID('[auth].[config]')
      )
        AND COL_LENGTH('[auth].[config]', 'funcionalidadId') IS NOT NULL
        CREATE INDEX [IX_Config_funcionalidadId]
          ON [auth].[config] ([funcionalidadId]);
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[config]', 'funcionalidadId') IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM sys.foreign_keys
           WHERE name = 'FK_Config_Funcionalidad'
             AND parent_object_id = OBJECT_ID('[auth].[config]')
         )
        ALTER TABLE [auth].[config]
          ADD CONSTRAINT [FK_Config_Funcionalidad]
          FOREIGN KEY ([funcionalidadId]) REFERENCES [config].[Funcionalidad] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── 6. Catálogos → nueva Funcionalidad ─────────────────────────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Catalogo_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[config].[Catalogo]')
      )
        ALTER TABLE [config].[Catalogo]
          ADD CONSTRAINT [FK_Catalogo_Funcionalidad]
          FOREIGN KEY ([funcionalidadId]) REFERENCES [config].[Funcionalidad] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // ── 1. Quitar la FK de catálogos ───────────────────────────────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Catalogo_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[config].[Catalogo]')
      )
        ALTER TABLE [config].[Catalogo] DROP CONSTRAINT [FK_Catalogo_Funcionalidad];
    `);

    // ── 2. auth.config vuelve a politicaId → config.Politica ───────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config] DROP CONSTRAINT [FK_Config_Funcionalidad];
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[config]', 'funcionalidadId') IS NOT NULL
         AND COL_LENGTH('[auth].[config]', 'politicaId') IS NULL
        EXEC sp_rename N'auth.config.funcionalidadId', N'politicaId', N'COLUMN';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Config_funcionalidadId'
          AND object_id = OBJECT_ID('[auth].[config]')
      )
        EXEC sp_rename N'auth.config.IX_Config_funcionalidadId', N'IX_Config_politicaId', N'INDEX';
    `);

    // ── 3. Renombrar Funcionalidad → Politica ──────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Politica]', 'U') IS NULL
        EXEC sp_rename N'config.Funcionalidad', N'Politica';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.key_constraints
        WHERE name = 'PK_config_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[config].[Politica]')
      )
        EXEC sp_rename N'config.PK_config_Funcionalidad', N'PK_config_Politica', N'OBJECT';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Funcionalidad_codigo'
          AND object_id = OBJECT_ID('[config].[Politica]')
      )
        EXEC sp_rename N'config.Politica.UQ_Funcionalidad_codigo', N'UQ_Politica_codigo', N'INDEX';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Funcionalidad_moduloId'
          AND object_id = OBJECT_ID('[config].[Politica]')
      )
        EXEC sp_rename N'config.Politica.IX_Funcionalidad_moduloId', N'IX_Politica_moduloId', N'INDEX';
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Funcionalidad_Modulo'
          AND parent_object_id = OBJECT_ID('[config].[Politica]')
      )
        EXEC sp_rename N'config.FK_Funcionalidad_Modulo', N'FK_Politica_Modulo', N'OBJECT';
    `);

    await queryRunner.query(`
      IF COL_LENGTH('[auth].[config]', 'politicaId') IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM sys.foreign_keys
           WHERE name = 'FK_Config_Politica'
             AND parent_object_id = OBJECT_ID('[auth].[config]')
         )
        ALTER TABLE [auth].[config]
          ADD CONSTRAINT [FK_Config_Politica]
          FOREIGN KEY ([politicaId]) REFERENCES [config].[Politica] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── 4. Recrear la tabla Funcionalidad de catálogos ─────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NULL
      CREATE TABLE [config].[Funcionalidad] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [moduloId] uniqueidentifier NOT NULL,
        [codigo] varchar(60) NOT NULL,
        [nombre] nvarchar(120) NOT NULL,
        [descripcion] nvarchar(255) NULL,
        [orden] int NOT NULL DEFAULT 0,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_config_Funcionalidad] PRIMARY KEY ([id])
      );
    `);

    // Solo las funcionalidades referenciadas por catálogos, conservando UUID.
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Politica]', 'U') IS NOT NULL
        INSERT INTO [config].[Funcionalidad]
          ([id], [moduloId], [codigo], [nombre], [descripcion], [orden], [activo], [created_at], [updated_at], [deleted_at])
        SELECT
          p.[id], p.[moduloId], p.[codigo], p.[nombre], p.[descripcion], p.[orden], p.[activo], p.[created_at], p.[updated_at], p.[deleted_at]
        FROM [config].[Politica] p
        WHERE EXISTS (SELECT 1 FROM [config].[Catalogo] c WHERE c.[funcionalidadId] = p.[id])
          AND NOT EXISTS (SELECT 1 FROM [config].[Funcionalidad] f WHERE f.[id] = p.[id]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Funcionalidad_codigo'
          AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
      CREATE UNIQUE INDEX [UQ_Funcionalidad_codigo]
        ON [config].[Funcionalidad] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Funcionalidad_moduloId'
          AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        CREATE INDEX [IX_Funcionalidad_moduloId]
          ON [config].[Funcionalidad] ([moduloId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Funcionalidad_Modulo'
          AND parent_object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
        ALTER TABLE [config].[Funcionalidad]
          ADD CONSTRAINT [FK_Funcionalidad_Modulo]
          FOREIGN KEY ([moduloId]) REFERENCES [config].[Modulo] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── 5. Catálogos → tabla Funcionalidad recreada ────────────────────────
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Catalogo_Funcionalidad'
          AND parent_object_id = OBJECT_ID('[config].[Catalogo]')
      )
        ALTER TABLE [config].[Catalogo]
          ADD CONSTRAINT [FK_Catalogo_Funcionalidad]
          FOREIGN KEY ([funcionalidadId]) REFERENCES [config].[Funcionalidad] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
  }
}