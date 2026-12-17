import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Caso 2 — paridad de la pantalla dinámica de Menús:
 * - Layout `PESTANAS` en `ui.UiPantalla`.
 * - `tipoDato = ICONO` en `ui.UiTablaColumna`.
 * - `cuerpoId` nullable en `ui.UiBoton` y `ui.UiFiltro` (NULL = global).
 *
 * Idempotente. Las FKs usan ON DELETE / ON UPDATE NO ACTION.
 */
export class AddPestanasCuerpoEnBotonFiltroEIcono1796100000000
  implements MigrationInterface
{
  name = 'AddPestanasCuerpoEnBotonFiltroEIcono1796100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── CHECK de layout con PESTANAS ────────────────────────────────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE name = 'CK_UiPantalla_layout'
          AND parent_object_id = OBJECT_ID('[ui].[UiPantalla]')
      )
        ALTER TABLE [ui].[UiPantalla] DROP CONSTRAINT [CK_UiPantalla_layout];
    `);
    await queryRunner.query(`
      ALTER TABLE [ui].[UiPantalla]
        ADD CONSTRAINT [CK_UiPantalla_layout]
        CHECK ([layout] IN ('CRUD_ESTANDAR', 'DOS_PANELES', 'SOLO_LECTURA', 'FORMULARIO', 'PESTANAS', 'PERSONALIZADO'));
    `);

    // ── CHECK de tipoDato con ICONO ─────────────────────────────────────────
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE name = 'CK_UiTablaColumna_tipoDato'
          AND parent_object_id = OBJECT_ID('[ui].[UiTablaColumna]')
      )
        ALTER TABLE [ui].[UiTablaColumna] DROP CONSTRAINT [CK_UiTablaColumna_tipoDato];
    `);
    await queryRunner.query(`
      ALTER TABLE [ui].[UiTablaColumna]
        ADD CONSTRAINT [CK_UiTablaColumna_tipoDato]
        CHECK ([tipoDato] IN ('TEXTO', 'NUMERO', 'MONEDA', 'FECHA', 'BOOLEAN_SWITCH', 'BADGE', 'CODIGO', 'ICONO'));
    `);

    // ── cuerpoId en UiBoton ────────────────────────────────────────────────
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiBoton]', 'cuerpoId') IS NULL
        ALTER TABLE [ui].[UiBoton] ADD [cuerpoId] uniqueidentifier NULL;
    `);
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_UiBoton_cuerpoId'
          AND parent_object_id = OBJECT_ID('[ui].[UiBoton]')
      )
        ALTER TABLE [ui].[UiBoton]
          ADD CONSTRAINT [FK_UiBoton_cuerpoId]
          FOREIGN KEY ([cuerpoId]) REFERENCES [ui].[UiCuerpo]([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_UiBoton_cuerpoId'
          AND object_id = OBJECT_ID('[ui].[UiBoton]')
      )
        CREATE INDEX [IX_UiBoton_cuerpoId] ON [ui].[UiBoton] ([cuerpoId]);
    `);

    // ── cuerpoId en UiFiltro ───────────────────────────────────────────────
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiFiltro]', 'cuerpoId') IS NULL
        ALTER TABLE [ui].[UiFiltro] ADD [cuerpoId] uniqueidentifier NULL;
    `);
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_UiFiltro_cuerpoId'
          AND parent_object_id = OBJECT_ID('[ui].[UiFiltro]')
      )
        ALTER TABLE [ui].[UiFiltro]
          ADD CONSTRAINT [FK_UiFiltro_cuerpoId]
          FOREIGN KEY ([cuerpoId]) REFERENCES [ui].[UiCuerpo]([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
    `);
    await queryRunner.query(`
      IF NOT EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_UiFiltro_cuerpoId'
          AND object_id = OBJECT_ID('[ui].[UiFiltro]')
      )
        CREATE INDEX [IX_UiFiltro_cuerpoId] ON [ui].[UiFiltro] ([cuerpoId]);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_UiFiltro_cuerpoId'
          AND parent_object_id = OBJECT_ID('[ui].[UiFiltro]')
      )
        ALTER TABLE [ui].[UiFiltro] DROP CONSTRAINT [FK_UiFiltro_cuerpoId];
    `);
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_UiFiltro_cuerpoId'
          AND object_id = OBJECT_ID('[ui].[UiFiltro]')
      )
        DROP INDEX [IX_UiFiltro_cuerpoId] ON [ui].[UiFiltro];
    `);
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiFiltro]', 'cuerpoId') IS NOT NULL
        ALTER TABLE [ui].[UiFiltro] DROP COLUMN [cuerpoId];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.foreign_keys
        WHERE name = 'FK_UiBoton_cuerpoId'
          AND parent_object_id = OBJECT_ID('[ui].[UiBoton]')
      )
        ALTER TABLE [ui].[UiBoton] DROP CONSTRAINT [FK_UiBoton_cuerpoId];
    `);
    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.indexes
        WHERE name = 'IX_UiBoton_cuerpoId'
          AND object_id = OBJECT_ID('[ui].[UiBoton]')
      )
        DROP INDEX [IX_UiBoton_cuerpoId] ON [ui].[UiBoton];
    `);
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiBoton]', 'cuerpoId') IS NOT NULL
        ALTER TABLE [ui].[UiBoton] DROP COLUMN [cuerpoId];
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE name = 'CK_UiTablaColumna_tipoDato'
          AND parent_object_id = OBJECT_ID('[ui].[UiTablaColumna]')
      )
        ALTER TABLE [ui].[UiTablaColumna] DROP CONSTRAINT [CK_UiTablaColumna_tipoDato];
    `);
    await queryRunner.query(`
      ALTER TABLE [ui].[UiTablaColumna]
        ADD CONSTRAINT [CK_UiTablaColumna_tipoDato]
        CHECK ([tipoDato] IN ('TEXTO', 'NUMERO', 'MONEDA', 'FECHA', 'BOOLEAN_SWITCH', 'BADGE', 'CODIGO'));
    `);

    await queryRunner.query(`
      IF EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE name = 'CK_UiPantalla_layout'
          AND parent_object_id = OBJECT_ID('[ui].[UiPantalla]')
      )
        ALTER TABLE [ui].[UiPantalla] DROP CONSTRAINT [CK_UiPantalla_layout];
    `);
    await queryRunner.query(`
      ALTER TABLE [ui].[UiPantalla]
        ADD CONSTRAINT [CK_UiPantalla_layout]
        CHECK ([layout] IN ('CRUD_ESTANDAR', 'DOS_PANELES', 'SOLO_LECTURA', 'FORMULARIO', 'PERSONALIZADO'));
    `);
  }
}
