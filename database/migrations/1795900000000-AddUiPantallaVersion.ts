import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Versión por pantalla para concurrencia optimista del editor de módulos.
 *
 * El `PUT /ui/admin/modulos/:pantallaId` compara la versión enviada por el
 * cliente con la almacenada; si difieren responde 409 y el asistente recarga.
 * Idempotente (COL_LENGTH).
 */
export class AddUiPantallaVersion1795900000000 implements MigrationInterface {
  name = 'AddUiPantallaVersion1795900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiPantalla]', 'version') IS NULL
        ALTER TABLE [ui].[UiPantalla]
          ADD [version] int NOT NULL
          CONSTRAINT [DF_UiPantalla_version] DEFAULT 1;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      IF COL_LENGTH('[ui].[UiPantalla]', 'version') IS NOT NULL
        ALTER TABLE [ui].[UiPantalla] DROP CONSTRAINT [DF_UiPantalla_version];

      IF COL_LENGTH('[ui].[UiPantalla]', 'version') IS NOT NULL
        ALTER TABLE [ui].[UiPantalla] DROP COLUMN [version];
    `);
  }
}
