import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Transición: Módulos/Políticas/Funcionalidades, Catálogos Maestros Jerárquicos
 * y ConfigGeneral apuntando a `CatalogoOpciones`.
 *
 * Estrategia elegida (Pausa #1): migración de transición, no reescritura del
 * historial. Funciona tanto en bases nuevas (que ejecutan 179530/179540 antes)
 * como en entornos donde esas migraciones ya corrieron:
 *
 *   1. Crea `config.Modulo`, `config.Politica` y `config.Funcionalidad` y copia
 *      los registros de `auth.ConfigModulo` / `auth.ConfigPolitica`
 *      conservando sus UUID (para no romper `auth.config.politicaId`).
 *   2. Crea `config.Catalogo` y `config.CatalogoOpciones`.
 *   3. Migra `Dominio` → `Catalogo` y `DominioValor` → `CatalogoOpciones`
 *      conservando los UUID (para no romper `ConfigGeneral`).
 *   4. Reapunta las FKs de `ConfigGeneral` a `CatalogoOpciones` y elimina
 *      `DominioRelacion`, `DominioValor` y `Dominio`.
 *   5. Crea los triggers de integridad jerárquica.
 *
 * Todas las FKs usan NO ACTION para evitar rutas de cascada múltiple en SQL
 * Server. Los triggers usan THROW (sin ROLLBACK explícito) para que el número
 * de error 51xxx llegue intacto a la capa NestJS y pueda traducirse a CAT-ERR-03.
 */
export class CreateModulosFuncionalidadesCatalogosYRefactorConfigGeneral1795500000000
  implements MigrationInterface
{
  name =
    'CreateModulosFuncionalidadesCatalogosYRefactorConfigGeneral1795500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── 0. Esquema ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF SCHEMA_ID('config') IS NULL
        EXEC('CREATE SCHEMA [config]');
    `);

    // ── 1. Módulos, Políticas y Funcionalidades ────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Modulo]', 'U') IS NULL
      CREATE TABLE [config].[Modulo] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [codigo] varchar(50) NOT NULL,
        [nombre] nvarchar(100) NOT NULL,
        [descripcion] nvarchar(255) NULL,
        [orden] int NOT NULL DEFAULT 0,
        [menuId] varchar(36) NULL,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_config_Modulo] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Politica]', 'U') IS NULL
      CREATE TABLE [config].[Politica] (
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
        CONSTRAINT [PK_config_Politica] PRIMARY KEY ([id])
      );
    `);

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

    // Copia conservando UUID (idempotente por id).
    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigModulo]', 'U') IS NOT NULL
      INSERT INTO [config].[Modulo]
        ([id], [codigo], [nombre], [descripcion], [orden], [menuId], [activo], [created_at], [updated_at], [deleted_at])
      SELECT m.[id], m.[codigo], m.[nombre], m.[descripcion], m.[orden], m.[menuId], m.[activo], m.[created_at], m.[updated_at], m.[deleted_at]
      FROM [auth].[ConfigModulo] m
      WHERE NOT EXISTS (SELECT 1 FROM [config].[Modulo] x WHERE x.[id] = m.[id]);
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigPolitica]', 'U') IS NOT NULL
      INSERT INTO [config].[Politica]
        ([id], [moduloId], [codigo], [nombre], [descripcion], [orden], [activo], [created_at], [updated_at], [deleted_at])
      SELECT p.[id], p.[moduloId], p.[codigo], p.[nombre], p.[descripcion], p.[orden], p.[activo], p.[created_at], p.[updated_at], p.[deleted_at]
      FROM [auth].[ConfigPolitica] p
      WHERE NOT EXISTS (SELECT 1 FROM [config].[Politica] x WHERE x.[id] = p.[id]);
    `);

    // Reapuntar `auth.config.politicaId` a `config.Politica`.
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_ConfigPolitica'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config] DROP CONSTRAINT [FK_Config_ConfigPolitica];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigPolitica]', 'U') IS NOT NULL
        DROP TABLE [auth].[ConfigPolitica];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigModulo]', 'U') IS NOT NULL
        DROP TABLE [auth].[ConfigModulo];
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_Politica'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config]
          ADD CONSTRAINT [FK_Config_Politica]
          FOREIGN KEY ([politicaId])
          REFERENCES [config].[Politica] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // Índices y FKs de la jerarquía Módulo → Política / Funcionalidad.
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Modulo_codigo' AND object_id = OBJECT_ID('[config].[Modulo]')
      )
      CREATE UNIQUE INDEX [UQ_Modulo_codigo]
        ON [config].[Modulo] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Politica_codigo' AND object_id = OBJECT_ID('[config].[Politica]')
      )
      CREATE UNIQUE INDEX [UQ_Politica_codigo]
        ON [config].[Politica] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Politica_moduloId' AND object_id = OBJECT_ID('[config].[Politica]')
      )
      CREATE INDEX [IX_Politica_moduloId] ON [config].[Politica] ([moduloId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Funcionalidad_codigo' AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
      CREATE UNIQUE INDEX [UQ_Funcionalidad_codigo]
        ON [config].[Funcionalidad] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Funcionalidad_moduloId' AND object_id = OBJECT_ID('[config].[Funcionalidad]')
      )
      CREATE INDEX [IX_Funcionalidad_moduloId] ON [config].[Funcionalidad] ([moduloId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Politica_Modulo'
          AND parent_object_id = OBJECT_ID('[config].[Politica]')
      )
        ALTER TABLE [config].[Politica]
          ADD CONSTRAINT [FK_Politica_Modulo]
          FOREIGN KEY ([moduloId]) REFERENCES [config].[Modulo] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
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

    // ── 2. Catálogos maestros jerárquicos ──────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Catalogo]', 'U') IS NULL
      CREATE TABLE [config].[Catalogo] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [funcionalidadId] uniqueidentifier NOT NULL,
        [catalogoPadreId] uniqueidentifier NULL,
        [codigo] varchar(30) NOT NULL,
        [nombre] nvarchar(100) NOT NULL,
        [descripcion] nvarchar(255) NULL,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_config_Catalogo] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[CatalogoOpciones]', 'U') IS NULL
      CREATE TABLE [config].[CatalogoOpciones] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [catalogoId] uniqueidentifier NOT NULL,
        [opcionPadreId] uniqueidentifier NULL,
        [codigo] varchar(30) NOT NULL,
        [nombre] nvarchar(100) NOT NULL,
        [orden] int NOT NULL DEFAULT 1,
        [porDefecto] bit NOT NULL DEFAULT 0,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_config_CatalogoOpciones] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_Catalogo_codigo' AND object_id = OBJECT_ID('[config].[Catalogo]')
      )
      CREATE UNIQUE INDEX [UQ_Catalogo_codigo]
        ON [config].[Catalogo] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Catalogo_funcionalidadId' AND object_id = OBJECT_ID('[config].[Catalogo]')
      )
      CREATE INDEX [IX_Catalogo_funcionalidadId] ON [config].[Catalogo] ([funcionalidadId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_Catalogo_catalogoPadreId' AND object_id = OBJECT_ID('[config].[Catalogo]')
      )
      CREATE INDEX [IX_Catalogo_catalogoPadreId] ON [config].[Catalogo] ([catalogoPadreId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_CatalogoOpciones_Catalogo_Codigo'
          AND object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
      CREATE UNIQUE INDEX [UQ_CatalogoOpciones_Catalogo_Codigo]
        ON [config].[CatalogoOpciones] ([catalogoId], [codigo])
        WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_CatalogoOpciones_catalogoId'
          AND object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
      CREATE INDEX [IX_CatalogoOpciones_catalogoId]
        ON [config].[CatalogoOpciones] ([catalogoId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_CatalogoOpciones_opcionPadreId'
          AND object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
      CREATE INDEX [IX_CatalogoOpciones_opcionPadreId]
        ON [config].[CatalogoOpciones] ([opcionPadreId]);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_CatalogoOpciones_Catalogo_Orden'
          AND object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
      CREATE INDEX [IX_CatalogoOpciones_Catalogo_Orden]
        ON [config].[CatalogoOpciones] ([catalogoId], [orden]);
    `);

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

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Catalogo_CatalogoPadre'
          AND parent_object_id = OBJECT_ID('[config].[Catalogo]')
      )
        ALTER TABLE [config].[Catalogo]
          ADD CONSTRAINT [FK_Catalogo_CatalogoPadre]
          FOREIGN KEY ([catalogoPadreId]) REFERENCES [config].[Catalogo] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_CatalogoOpciones_Catalogo'
          AND parent_object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
        ALTER TABLE [config].[CatalogoOpciones]
          ADD CONSTRAINT [FK_CatalogoOpciones_Catalogo]
          FOREIGN KEY ([catalogoId]) REFERENCES [config].[Catalogo] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_CatalogoOpciones_OpcionPadre'
          AND parent_object_id = OBJECT_ID('[config].[CatalogoOpciones]')
      )
        ALTER TABLE [config].[CatalogoOpciones]
          ADD CONSTRAINT [FK_CatalogoOpciones_OpcionPadre]
          FOREIGN KEY ([opcionPadreId]) REFERENCES [config].[CatalogoOpciones] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── 3. Migración de datos Dominio / DominioValor ───────────────────────
    // Funcionalidad contenedora para los catálogos heredados.
    await queryRunner.query(`
      IF NOT EXISTS (SELECT 1 FROM [config].[Modulo] WHERE [codigo] = 'MOD_SISTEMA')
      INSERT INTO [config].[Modulo] ([id], [codigo], [nombre], [descripcion], [orden], [activo])
      VALUES (NEWID(), 'MOD_SISTEMA', 'Sistema',
              'Parámetros generales y catálogos transversales del sistema', 99, 1);
    `);

    await queryRunner.query(`
      IF NOT EXISTS (SELECT 1 FROM [config].[Funcionalidad] WHERE [codigo] = 'FUNC_CONFIG_GENERAL')
      INSERT INTO [config].[Funcionalidad] ([id], [moduloId], [codigo], [nombre], [descripcion], [orden], [activo])
      SELECT NEWID(), [id], 'FUNC_CONFIG_GENERAL', 'Configuración General',
             'Catálogos maestros que alimentan la configuración institucional', 1, 1
      FROM [config].[Modulo] WHERE [codigo] = 'MOD_SISTEMA';
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Dominio]', 'U') IS NOT NULL
      INSERT INTO [config].[Catalogo]
        ([id], [funcionalidadId], [catalogoPadreId], [codigo], [nombre], [descripcion], [activo], [created_at], [updated_at], [deleted_at])
      SELECT
        d.[id],
        (SELECT TOP 1 [id] FROM [config].[Funcionalidad] WHERE [codigo] = 'FUNC_CONFIG_GENERAL'),
        NULL,
        d.[codigo],
        d.[nombre],
        d.[descripcion],
        d.[activo],
        d.[created_at],
        d.[updated_at],
        d.[deleted_at]
      FROM [config].[Dominio] d
      WHERE NOT EXISTS (SELECT 1 FROM [config].[Catalogo] c WHERE c.[id] = d.[id]);
    `);

    // Jerarquía entre catálogos: se deriva del dominio del `padreId` de sus valores.
    await queryRunner.query(`
      IF OBJECT_ID('[config].[Dominio]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[DominioValor]', 'U') IS NOT NULL
      UPDATE c
      SET c.[catalogoPadreId] = padreCatalogo.[id]
      FROM [config].[Catalogo] c
      INNER JOIN [config].[Dominio] d ON d.[id] = c.[id]
      CROSS APPLY (
        SELECT TOP 1 dvPadre.[dominioId]
        FROM [config].[DominioValor] dv
        INNER JOIN [config].[DominioValor] dvPadre ON dvPadre.[id] = dv.[padreId]
        WHERE dv.[dominioId] = d.[id]
      ) origen
      INNER JOIN [config].[Catalogo] padreCatalogo ON padreCatalogo.[id] = origen.[dominioId]
      WHERE c.[catalogoPadreId] IS NULL;
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[DominioValor]', 'U') IS NOT NULL
      INSERT INTO [config].[CatalogoOpciones]
        ([id], [catalogoId], [opcionPadreId], [codigo], [nombre], [orden], [porDefecto], [activo], [created_at], [updated_at], [deleted_at])
      SELECT
        dv.[id],
        dv.[dominioId],
        dv.[padreId],
        dv.[codigo],
        dv.[nombre],
        CASE WHEN dv.[ordenMenu] IS NULL OR dv.[ordenMenu] < 1 THEN 1 ELSE dv.[ordenMenu] END,
        0,
        dv.[activo],
        dv.[created_at],
        dv.[updated_at],
        dv.[deleted_at]
      FROM [config].[DominioValor] dv
      WHERE NOT EXISTS (SELECT 1 FROM [config].[CatalogoOpciones] o WHERE o.[id] = dv.[id]);
    `);

    // Primera opción de cada rama como predeterminada (solo datos heredados).
    // Sin CTE: `WITH` debe abrir el lote y aquí va precedido de un IF.
    await queryRunner.query(`
      IF OBJECT_ID('[config].[DominioValor]', 'U') IS NOT NULL
      UPDATE o
      SET o.[porDefecto] = CASE WHEN (
        SELECT COUNT(*)
        FROM [config].[CatalogoOpciones] o2
        WHERE o2.[deleted_at] IS NULL
          AND o2.[catalogoId] = o.[catalogoId]
          AND ISNULL(o2.[opcionPadreId], '00000000-0000-0000-0000-000000000000')
            = ISNULL(o.[opcionPadreId], '00000000-0000-0000-0000-000000000000')
          AND (o2.[orden] < o.[orden]
               OR (o2.[orden] = o.[orden] AND o2.[codigo] < o.[codigo]))
      ) = 0 THEN 1 ELSE 0 END
      FROM [config].[CatalogoOpciones] o
      WHERE o.[deleted_at] IS NULL;
    `);

    // ── 4. ConfigGeneral → CatalogoOpciones ────────────────────────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_CasaCentral'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_CasaCentral];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_Pais'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_Pais];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_Moneda'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_Moneda];
    `);

    await queryRunner.query(`
      IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID('[config].[ConfigGeneral]'))
         AND NOT EXISTS (
           SELECT 1 FROM sys.foreign_keys
           WHERE name = 'FK_ConfigGeneral_CasaCentral'
             AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
         )
        ALTER TABLE [config].[ConfigGeneral]
          ADD CONSTRAINT [FK_ConfigGeneral_CasaCentral]
          FOREIGN KEY ([codigoCasaCentral]) REFERENCES [config].[CatalogoOpciones] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID('[config].[ConfigGeneral]'))
         AND NOT EXISTS (
           SELECT 1 FROM sys.foreign_keys
           WHERE name = 'FK_ConfigGeneral_Pais'
             AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
         )
        ALTER TABLE [config].[ConfigGeneral]
          ADD CONSTRAINT [FK_ConfigGeneral_Pais]
          FOREIGN KEY ([pais]) REFERENCES [config].[CatalogoOpciones] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID('[config].[ConfigGeneral]'))
         AND NOT EXISTS (
           SELECT 1 FROM sys.foreign_keys
           WHERE name = 'FK_ConfigGeneral_Moneda'
             AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
         )
        ALTER TABLE [config].[ConfigGeneral]
          ADD CONSTRAINT [FK_ConfigGeneral_Moneda]
          FOREIGN KEY ([monedaPrincipal]) REFERENCES [config].[CatalogoOpciones] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // ── 5. Limpieza de las tablas obsoletas ────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[DominioRelacion]', 'U') IS NOT NULL
        DROP TABLE [config].[DominioRelacion];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[DominioValor]', 'U') IS NOT NULL
        DROP TABLE [config].[DominioValor];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Dominio]', 'U') IS NOT NULL
        DROP TABLE [config].[Dominio];
    `);

    // ── 5.1 Permisos: DOMINIO_* → CATALOGO_* (conservando UUID y asignaciones)
    await queryRunner.query(`
      IF OBJECT_ID('[auth].[Permiso]', 'U') IS NOT NULL
      UPDATE [auth].[Permiso]
      SET [codigo] = REPLACE([codigo], 'DOMINIO_', 'CATALOGO_'),
          [modulo] = 'Catalogos',
          [descripcion] = REPLACE([descripcion], 'dominios, valores y relaciones de dominios maestros', 'catálogos maestros y sus opciones')
      WHERE [codigo] LIKE 'DOMINIO[_]%';
    `);

    // ── 6. Triggers de integridad jerárquica ───────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[config].[TR_CatalogoOpciones_IntegridadJerarquia]', 'TR') IS NOT NULL
        DROP TRIGGER [config].[TR_CatalogoOpciones_IntegridadJerarquia];
    `);

    await queryRunner.query(`
      CREATE TRIGGER [config].[TR_CatalogoOpciones_IntegridadJerarquia]
      ON [config].[CatalogoOpciones]
      AFTER INSERT, UPDATE
      AS
      BEGIN
        SET NOCOUNT ON;

        -- 1. Una opción no puede ser padre de sí misma.
        IF EXISTS (
          SELECT 1 FROM inserted i
          WHERE i.[deleted_at] IS NULL
            AND i.[opcionPadreId] IS NOT NULL
            AND i.[id] = i.[opcionPadreId]
        )
        BEGIN
          THROW 51001, 'CAT-ERR-03: Una opción de catálogo no puede referenciarse a sí misma como opción padre.', 1;
          RETURN;
        END

        -- 2. Catálogo raíz => opcionPadreId obligatoriamente NULL.
        IF EXISTS (
          SELECT 1 FROM inserted i
          INNER JOIN [config].[Catalogo] c ON c.[id] = i.[catalogoId]
          WHERE i.[deleted_at] IS NULL
            AND c.[catalogoPadreId] IS NULL
            AND i.[opcionPadreId] IS NOT NULL
        )
        BEGIN
          THROW 51002, 'CAT-ERR-03: Un catálogo raíz (sin catálogo padre) no permite asignar una opción padre.', 1;
          RETURN;
        END

        -- 3. Catálogo hijo => opcionPadreId obligatorio.
        IF EXISTS (
          SELECT 1 FROM inserted i
          INNER JOIN [config].[Catalogo] c ON c.[id] = i.[catalogoId]
          WHERE i.[deleted_at] IS NULL
            AND c.[catalogoPadreId] IS NOT NULL
            AND i.[opcionPadreId] IS NULL
        )
        BEGIN
          THROW 51003, 'CAT-ERR-03: Debe seleccionar una Opción Padre válida para este catálogo hijo.', 1;
          RETURN;
        END

        -- 4. La opción padre debe pertenecer al catálogo padre y estar viva.
        IF EXISTS (
          SELECT 1 FROM inserted i
          INNER JOIN [config].[Catalogo] c ON c.[id] = i.[catalogoId]
          LEFT JOIN [config].[CatalogoOpciones] padre
                 ON padre.[id] = i.[opcionPadreId]
                AND padre.[deleted_at] IS NULL
          WHERE i.[deleted_at] IS NULL
            AND c.[catalogoPadreId] IS NOT NULL
            AND (padre.[id] IS NULL OR padre.[catalogoId] <> c.[catalogoPadreId])
        )
        BEGIN
          THROW 51004, 'CAT-ERR-03: La Opción Padre seleccionada no existe o no pertenece al Catálogo Padre correspondiente.', 1;
          RETURN;
        END
      END;
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[TR_Catalogo_IntegridadJerarquia]', 'TR') IS NOT NULL
        DROP TRIGGER [config].[TR_Catalogo_IntegridadJerarquia];
    `);

    await queryRunner.query(`
      CREATE TRIGGER [config].[TR_Catalogo_IntegridadJerarquia]
      ON [config].[Catalogo]
      AFTER INSERT, UPDATE
      AS
      BEGIN
        SET NOCOUNT ON;

        -- 1. Un catálogo no puede ser padre de sí mismo.
        IF EXISTS (
          SELECT 1 FROM inserted i
          WHERE i.[deleted_at] IS NULL
            AND i.[catalogoPadreId] IS NOT NULL
            AND i.[id] = i.[catalogoPadreId]
        )
        BEGIN
          THROW 51005, 'CAT-ERR-02: Un catálogo no puede ser padre de sí mismo.', 1;
          RETURN;
        END

        -- 2. No se puede cambiar el catálogo padre si ya existen opciones.
        IF UPDATE([catalogoPadreId])
        BEGIN
          IF EXISTS (
            SELECT 1
            FROM inserted i
            INNER JOIN deleted d ON d.[id] = i.[id]
            WHERE i.[deleted_at] IS NULL
              AND ISNULL(i.[catalogoPadreId], '00000000-0000-0000-0000-000000000000')
                <> ISNULL(d.[catalogoPadreId], '00000000-0000-0000-0000-000000000000')
              AND EXISTS (
                SELECT 1 FROM [config].[CatalogoOpciones] o
                WHERE o.[catalogoId] = i.[id] AND o.[deleted_at] IS NULL
              )
          )
          BEGIN
            THROW 51006, 'CAT-ERR-05: No es posible modificar el Catálogo Padre mientras el catálogo tenga opciones registradas. Elimine o depure primero sus opciones.', 1;
            RETURN;
          END
        END
      END;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Triggers primero: bloquean el cambio de catálogo padre.
    await queryRunner.query(`
      IF OBJECT_ID('[config].[TR_CatalogoOpciones_IntegridadJerarquia]', 'TR') IS NOT NULL
        DROP TRIGGER [config].[TR_CatalogoOpciones_IntegridadJerarquia];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[TR_Catalogo_IntegridadJerarquia]', 'TR') IS NOT NULL
        DROP TRIGGER [config].[TR_Catalogo_IntegridadJerarquia];
    `);

    // ConfigGeneral vuelve a quedar sin FKs hacia catálogos.
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_CasaCentral'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_CasaCentral];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_Pais'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_Pais];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigGeneral_Moneda'
          AND parent_object_id = OBJECT_ID('[config].[ConfigGeneral]')
      )
        ALTER TABLE [config].[ConfigGeneral] DROP CONSTRAINT [FK_ConfigGeneral_Moneda];
    `);

    // Restaurar Módulos/Políticas en el esquema auth.
    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigModulo]', 'U') IS NULL
      CREATE TABLE [auth].[ConfigModulo] (
        [id] uniqueidentifier NOT NULL,
        [codigo] varchar(50) NOT NULL,
        [nombre] nvarchar(100) NOT NULL,
        [descripcion] nvarchar(255) NULL,
        [orden] int NOT NULL DEFAULT 0,
        [menuId] varchar(36) NULL,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_auth_ConfigModulo] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigModulo]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Modulo]', 'U') IS NOT NULL
      INSERT INTO [auth].[ConfigModulo]
        ([id], [codigo], [nombre], [descripcion], [orden], [menuId], [activo], [created_at], [updated_at], [deleted_at])
      SELECT m.[id], m.[codigo], m.[nombre], m.[descripcion], m.[orden], m.[menuId], m.[activo], m.[created_at], m.[updated_at], m.[deleted_at]
      FROM [config].[Modulo] m
      WHERE NOT EXISTS (SELECT 1 FROM [auth].[ConfigModulo] x WHERE x.[id] = m.[id]);
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigPolitica]', 'U') IS NULL
      CREATE TABLE [auth].[ConfigPolitica] (
        [id] uniqueidentifier NOT NULL,
        [moduloId] uniqueidentifier NOT NULL,
        [codigo] varchar(50) NOT NULL,
        [nombre] nvarchar(100) NOT NULL,
        [descripcion] nvarchar(255) NULL,
        [orden] int NOT NULL DEFAULT 0,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_auth_ConfigPolitica] PRIMARY KEY ([id])
      );
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[ConfigPolitica]', 'U') IS NOT NULL
         AND OBJECT_ID('[config].[Politica]', 'U') IS NOT NULL
      INSERT INTO [auth].[ConfigPolitica]
        ([id], [moduloId], [codigo], [nombre], [descripcion], [orden], [activo], [created_at], [updated_at], [deleted_at])
      SELECT p.[id], p.[moduloId], p.[codigo], p.[nombre], p.[descripcion], p.[orden], p.[activo], p.[created_at], p.[updated_at], p.[deleted_at]
      FROM [config].[Politica] p
      WHERE NOT EXISTS (SELECT 1 FROM [auth].[ConfigPolitica] x WHERE x.[id] = p.[id]);
    `);

    // Restaurar índices y FK de la jerarquía previa.
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_ConfigModulo_codigo' AND object_id = OBJECT_ID('[auth].[ConfigModulo]')
      )
      CREATE UNIQUE INDEX [UQ_ConfigModulo_codigo]
        ON [auth].[ConfigModulo] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'UQ_ConfigPolitica_codigo' AND object_id = OBJECT_ID('[auth].[ConfigPolitica]')
      )
      CREATE UNIQUE INDEX [UQ_ConfigPolitica_codigo]
        ON [auth].[ConfigPolitica] ([codigo]) WHERE [deleted_at] IS NULL;
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_ConfigPolitica_ConfigModulo'
          AND parent_object_id = OBJECT_ID('[auth].[ConfigPolitica]')
      )
        ALTER TABLE [auth].[ConfigPolitica]
          ADD CONSTRAINT [FK_ConfigPolitica_ConfigModulo]
          FOREIGN KEY ([moduloId]) REFERENCES [auth].[ConfigModulo] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_Politica'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config] DROP CONSTRAINT [FK_Config_Politica];
    `);

    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_Config_ConfigPolitica'
          AND parent_object_id = OBJECT_ID('[auth].[config]')
      )
        ALTER TABLE [auth].[config]
          ADD CONSTRAINT [FK_Config_ConfigPolitica]
          FOREIGN KEY ([politicaId]) REFERENCES [auth].[ConfigPolitica] ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);

    // Eliminar catálogos y funcionalidades.
    await queryRunner.query(`
      IF OBJECT_ID('[config].[CatalogoOpciones]', 'U') IS NOT NULL
        DROP TABLE [config].[CatalogoOpciones];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Catalogo]', 'U') IS NOT NULL
        DROP TABLE [config].[Catalogo];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Funcionalidad]', 'U') IS NOT NULL
        DROP TABLE [config].[Funcionalidad];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Politica]', 'U') IS NOT NULL
        DROP TABLE [config].[Politica];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[config].[Modulo]', 'U') IS NOT NULL
        DROP TABLE [config].[Modulo];
    `);

    await queryRunner.query(`
      IF OBJECT_ID('[auth].[Permiso]', 'U') IS NOT NULL
      UPDATE [auth].[Permiso]
      SET [codigo] = REPLACE([codigo], 'CATALOGO_', 'DOMINIO_'),
          [modulo] = 'Dominios'
      WHERE [codigo] LIKE 'CATALOGO[_]%';
    `);
  }
}