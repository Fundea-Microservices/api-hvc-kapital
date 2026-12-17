import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Caso 3 — Sedes:
 * - Renombre físico auth.sucursal → auth.Sede y auth.Usuario.sucursalId → sedeId.
 * - Columnas legadas municipio/departamento → municipioLegado/departamentoLegado.
 * - Campos nuevos: paisId, departamentoId, municipioId, correoElectronico, operadorAutorizado.
 * - Permisos SUCURSAL_* → SEDE_* conservando UUID.
 * - Acciones UI ABRIR/EDITAR/ELIMINAR_SUCURSAL → *_SEDE.
 */
export class RenameSucursalToSedeAndAddFields1796200000000 implements MigrationInterface {
  name = 'RenameSucursalToSedeAndAddFields1796200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1) Tabla auth.sucursal → auth.Sede
    await queryRunner.query(`
      IF OBJECT_ID('[auth].[sucursal]', 'U') IS NOT NULL
         AND OBJECT_ID('[auth].[Sede]', 'U') IS NULL
        EXEC sp_rename N'auth.sucursal', N'Sede';
    `);

    // 2) Columnas legadas de texto
    await queryRunner.query(`
      IF COL_LENGTH('auth.Sede', 'municipio') IS NOT NULL
         AND COL_LENGTH('auth.Sede', 'municipioLegado') IS NULL
        EXEC sp_rename N'auth.Sede.municipio', N'municipioLegado', N'COLUMN';
      IF COL_LENGTH('auth.Sede', 'departamento') IS NOT NULL
         AND COL_LENGTH('auth.Sede', 'departamentoLegado') IS NULL
        EXEC sp_rename N'auth.Sede.departamento', N'departamentoLegado', N'COLUMN';
    `);

    // 3) Usuario.sucursalId → sedeId
    await queryRunner.query(`
      IF COL_LENGTH('auth.usuario', 'sucursalId') IS NOT NULL
         AND COL_LENGTH('auth.usuario', 'sedeId') IS NULL
        EXEC sp_rename N'auth.usuario.sucursalId', N'sedeId', N'COLUMN';
      IF OBJECT_ID('auth.user_sucursal', 'F') IS NOT NULL
        EXEC sp_rename N'auth.user_sucursal', N'FK_Usuario_Sede', N'OBJECT';
    `);

    // 4) Campos nuevos
    await queryRunner.query(`
      IF COL_LENGTH('auth.Sede', 'paisId') IS NULL
        ALTER TABLE [auth].[Sede] ADD [paisId] uniqueidentifier NULL;
      IF COL_LENGTH('auth.Sede', 'departamentoId') IS NULL
        ALTER TABLE [auth].[Sede] ADD [departamentoId] uniqueidentifier NULL;
      IF COL_LENGTH('auth.Sede', 'municipioId') IS NULL
        ALTER TABLE [auth].[Sede] ADD [municipioId] uniqueidentifier NULL;
      IF COL_LENGTH('auth.Sede', 'correoElectronico') IS NULL
        ALTER TABLE [auth].[Sede] ADD [correoElectronico] nvarchar(150) NULL;
      IF COL_LENGTH('auth.Sede', 'operadorAutorizado') IS NULL
        ALTER TABLE [auth].[Sede] ADD [operadorAutorizado] nvarchar(150) NULL;
    `);

    // Columnas legadas pasan a nullable (los campos nuevos son la fuente principal).
    await queryRunner.query(`
      ALTER TABLE [auth].[Sede] ALTER COLUMN [municipioLegado] nvarchar(100) NULL;
      ALTER TABLE [auth].[Sede] ALTER COLUMN [departamentoLegado] nvarchar(100) NULL;
    `);

    // 5) FKs e índices
    const fks: Array<[string, string, string]> = [
      ['FK_Sede_Pais', 'paisId', 'IX_Sede_Pais'],
      ['FK_Sede_Departamento', 'departamentoId', 'IX_Sede_Departamento'],
      ['FK_Sede_Municipio', 'municipioId', 'IX_Sede_Municipio'],
    ];

    for (const [fk, columna, indice] of fks) {
      await queryRunner.query(`
        IF OBJECT_ID('[auth].[${fk}]', 'F') IS NULL
          ALTER TABLE [auth].[Sede]
            ADD CONSTRAINT [${fk}] FOREIGN KEY ([${columna}])
            REFERENCES [config].[CatalogoOpciones]([id]) ON DELETE NO ACTION;
        IF NOT EXISTS (
          SELECT 1 FROM sys.indexes
           WHERE name = '${indice}'
             AND object_id = OBJECT_ID('[auth].[Sede]')
        )
          CREATE INDEX [${indice}] ON [auth].[Sede] ([${columna}]);
      `);
    }

    // 6) Permisos SUCURSAL_* → SEDE_* conservando UUID
    await queryRunner.query(`
      UPDATE [auth].[Permiso]
         SET [codigo] = 'SEDE_' + SUBSTRING([codigo], 10, 50),
             [modulo] = 'Sedes',
             [descripcion] = REPLACE([descripcion], 'sucursales', 'sedes')
       WHERE [codigo] LIKE 'SUCURSAL[_]%';
    `);

    // 7) Acciones UI
    const acciones: Array<[string, string]> = [
      ['ABRIR_SUCURSAL', 'ABRIR_SEDE'],
      ['EDITAR_SUCURSAL', 'EDITAR_SEDE'],
      ['ELIMINAR_SUCURSAL', 'ELIMINAR_SEDE'],
    ];

    for (const [viejo, nuevo] of acciones) {
      await queryRunner.query(`
        UPDATE [ui].[UiAccion]
           SET [codigo] = '${nuevo}'
         WHERE [codigo] = '${viejo}'
           AND NOT EXISTS (SELECT 1 FROM [ui].[UiAccion] WHERE [codigo] = '${nuevo}');
      `);
    }

    await queryRunner.query(`
      UPDATE [ui].[UiAccion]
         SET [endpoint] = REPLACE([endpoint], '/v1/auth/sucursal', '/v1/auth/sedes'),
             [manejadorCodigo] = REPLACE([manejadorCodigo], 'MODAL_SUCURSAL', 'MODAL_SEDE'),
             [descripcion] = REPLACE([descripcion], 'sede', 'sede')
       WHERE [codigo] IN ('ABRIR_SEDE', 'EDITAR_SEDE', 'ELIMINAR_SEDE');
    `);

    // 8) Datos existentes: si texto legado coincide con opciones de Guatemala,
    //    enlazar país/departamento/municipio (backfill no destructivo).
    await queryRunner.query(`
      UPDATE s
         SET s.paisId = p.id
        FROM [auth].[Sede] s
        JOIN [config].[Catalogo] c ON c.codigo = 'PAIS'
        JOIN [config].[CatalogoOpciones] p ON p.catalogoId = c.id AND p.codigo = 'GT'
       WHERE s.paisId IS NULL;
    `);

    await queryRunner.query(`
      UPDATE s
         SET s.departamentoId = d.id
        FROM [auth].[Sede] s
        JOIN [config].[CatalogoOpciones] p ON p.id = s.paisId
        JOIN [config].[Catalogo] cd ON cd.codigo = 'DEPARTAMENTO'
        JOIN [config].[CatalogoOpciones] d
          ON d.catalogoId = cd.id
         AND d.opcionPadreId = p.id
         AND UPPER(d.nombre) = UPPER(s.departamentoLegado)
       WHERE s.departamentoId IS NULL;
    `);

    await queryRunner.query(`
      UPDATE s
         SET s.municipioId = m.id
        FROM [auth].[Sede] s
        JOIN [config].[Catalogo] cm ON cm.codigo = 'MUNICIPIO'
        JOIN [config].[CatalogoOpciones] m
          ON m.catalogoId = cm.id
         AND m.opcionPadreId = s.departamentoId
         AND UPPER(m.nombre) = UPPER(s.municipioLegado)
       WHERE s.municipioId IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE [auth].[Permiso]
         SET [codigo] = 'SUCURSAL_' + SUBSTRING([codigo], 6, 50),
             [modulo] = 'Sucursales',
             [descripcion] = REPLACE([descripcion], 'sedes', 'sucursales')
       WHERE [codigo] LIKE 'SEDE[_]%';
    `);

    for (const [viejo, nuevo] of [
      ['ABRIR_SUCURSAL', 'ABRIR_SEDE'],
      ['EDITAR_SUCURSAL', 'EDITAR_SEDE'],
      ['ELIMINAR_SUCURSAL', 'ELIMINAR_SEDE'],
    ]) {
      await queryRunner.query(`
        UPDATE [ui].[UiAccion]
           SET [codigo] = '${viejo}',
               [endpoint] = REPLACE([endpoint], '/v1/auth/sedes', '/v1/auth/sucursal'),
               [manejadorCodigo] = REPLACE([manejadorCodigo], 'MODAL_SEDE', 'MODAL_SUCURSAL')
         WHERE [codigo] = '${nuevo}';
      `);
    }

    for (const [fk, , indice] of [
      ['FK_Sede_Pais', 'paisId', 'IX_Sede_Pais'],
      ['FK_Sede_Departamento', 'departamentoId', 'IX_Sede_Departamento'],
      ['FK_Sede_Municipio', 'municipioId', 'IX_Sede_Municipio'],
    ]) {
      await queryRunner.query(`
        IF OBJECT_ID('[auth].[${fk}]', 'F') IS NOT NULL
          ALTER TABLE [auth].[Sede] DROP CONSTRAINT [${fk}];
        IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = '${indice}' AND object_id = OBJECT_ID('[auth].[Sede]'))
          DROP INDEX [${indice}] ON [auth].[Sede];
      `);
    }

    await queryRunner.query(`
      IF COL_LENGTH('auth.Sede', 'paisId') IS NOT NULL ALTER TABLE [auth].[Sede] DROP COLUMN [paisId];
      IF COL_LENGTH('auth.Sede', 'departamentoId') IS NOT NULL ALTER TABLE [auth].[Sede] DROP COLUMN [departamentoId];
      IF COL_LENGTH('auth.Sede', 'municipioId') IS NOT NULL ALTER TABLE [auth].[Sede] DROP COLUMN [municipioId];
      IF COL_LENGTH('auth.Sede', 'correoElectronico') IS NOT NULL ALTER TABLE [auth].[Sede] DROP COLUMN [correoElectronico];
      IF COL_LENGTH('auth.Sede', 'operadorAutorizado') IS NOT NULL ALTER TABLE [auth].[Sede] DROP COLUMN [operadorAutorizado];
      IF COL_LENGTH('auth.Sede', 'municipioLegado') IS NOT NULL
        EXEC sp_rename N'auth.Sede.municipioLegado', N'municipio', N'COLUMN';
      IF COL_LENGTH('auth.Sede', 'departamentoLegado') IS NOT NULL
        EXEC sp_rename N'auth.Sede.departamentoLegado', N'departamento', N'COLUMN';
    `);

    await queryRunner.query(`
      IF COL_LENGTH('auth.usuario', 'sedeId') IS NOT NULL
         AND COL_LENGTH('auth.usuario', 'sucursalId') IS NULL
        EXEC sp_rename N'auth.usuario.sedeId', N'sucursalId', N'COLUMN';
      IF OBJECT_ID('auth.FK_Usuario_Sede', 'F') IS NOT NULL
        EXEC sp_rename N'auth.FK_Usuario_Sede', N'user_sucursal', N'OBJECT';
      IF OBJECT_ID('[auth].[Sede]', 'U') IS NOT NULL
         AND OBJECT_ID('[auth].[sucursal]', 'U') IS NULL
        EXEC sp_rename N'auth.Sede', N'sucursal';
    `);
  }
}
