import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema `ui` — motor de Frontend Dinámico (parametrización de interfaz).
 *
 * Decisiones de etapa:
 * - Esquema independiente `ui` (no `config`): son datos de generación de UI.
 * - PK/FK `uniqueidentifier`, coherente con `auth.Menu`, `auth.Permiso` y
 *   `auth.Usuario`; `UiVersionConfig` usa `int` porque es un singleton.
 * - Todas las FKs usan ON DELETE / ON UPDATE NO ACTION para no introducir
 *   rutas de cascada múltiple ni ciclos en SQL Server.
 * - Los códigos son únicos solo entre los registros vivos (índice filtrado por
 *   `deleted_at IS NULL`), de modo que un código puede reutilizarse tras un
 *   borrado lógico.
 * - `UiBitacoraConfig` es append-only: sin `updated_at` ni `deleted_at`.
 *
 * Idempotente (IF OBJECT_ID / sys.indexes / sys.foreign_keys).
 */
export class CreateUiSchema1795800000000 implements MigrationInterface {
  name = 'CreateUiSchema1795800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Esquema ────────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF SCHEMA_ID('ui') IS NULL
        EXEC('CREATE SCHEMA [ui]');
    `);

    // ── UiPantalla ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiPantalla]', 'U') IS NULL
      CREATE TABLE [ui].[UiPantalla] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [codigo] varchar(80) NOT NULL,
        [menuId] uniqueidentifier NULL,
        [tipo] varchar(20) NOT NULL DEFAULT 'GENERICA',
        [layout] varchar(30) NOT NULL DEFAULT 'CRUD_ESTANDAR',
        [componenteCodigo] varchar(120) NULL,
        [tituloOverride] nvarchar(160) NULL,
        [iconoOverride] varchar(80) NULL,
        [mostrarBreadcrumb] bit NOT NULL DEFAULT 1,
        [mostrarEncabezado] bit NOT NULL DEFAULT 1,
        [mostrarFiltros] bit NOT NULL DEFAULT 1,
        [orden] int NOT NULL DEFAULT 0,
        [visible] bit NOT NULL DEFAULT 1,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiPantalla] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiPantalla_tipo]
          CHECK ([tipo] IN ('GENERICA', 'ESPECIAL')),
        CONSTRAINT [CK_UiPantalla_layout]
          CHECK ([layout] IN ('CRUD_ESTANDAR', 'DOS_PANELES', 'SOLO_LECTURA', 'FORMULARIO', 'PERSONALIZADO')),
        CONSTRAINT [CK_UiPantalla_componenteEspecial]
          CHECK ([tipo] <> 'ESPECIAL' OR [componenteCodigo] IS NOT NULL)
      );
    `);

    // ── UiAccion ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiAccion]', 'U') IS NULL
      CREATE TABLE [ui].[UiAccion] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [codigo] varchar(80) NOT NULL,
        [descripcion] nvarchar(300) NULL,
        [tipo] varchar(40) NOT NULL,
        [ejecucion] varchar(20) NOT NULL DEFAULT 'CLIENTE',
        [manejadorCodigo] varchar(120) NULL,
        [endpoint] varchar(300) NULL,
        [metodoHttp] varchar(10) NULL,
        [parametrosJson] nvarchar(max) NULL,
        [requiereConfirmacion] bit NOT NULL DEFAULT 0,
        [confirmacionTitulo] nvarchar(160) NULL,
        [confirmacionTexto] nvarchar(300) NULL,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiAccion] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiAccion_tipo]
          CHECK ([tipo] IN ('ABRIR_MODAL', 'NAVEGAR', 'DESCARGAR', 'CAMBIAR_CUERPO', 'EJECUTAR_ENDPOINT', 'ALTERNAR_ESTADO', 'CONFIRMAR_ELIMINACION')),
        CONSTRAINT [CK_UiAccion_ejecucion]
          CHECK ([ejecucion] IN ('CLIENTE', 'SERVIDOR')),
        CONSTRAINT [CK_UiAccion_metodoHttp]
          CHECK ([metodoHttp] IS NULL OR [metodoHttp] IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE'))
      );
    `);

    // ── UiBoton ────────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiBoton]', 'U') IS NULL
      CREATE TABLE [ui].[UiBoton] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [pantallaId] uniqueidentifier NOT NULL,
        [codigo] varchar(80) NOT NULL,
        [etiqueta] nvarchar(120) NOT NULL,
        [icono] varchar(80) NULL,
        [variante] varchar(20) NOT NULL DEFAULT 'PRIMARY',
        [ambito] varchar(20) NOT NULL,
        [orden] int NOT NULL DEFAULT 0,
        [accionId] uniqueidentifier NOT NULL,
        [permisoId] uniqueidentifier NULL,
        [tooltip] nvarchar(200) NULL,
        [visibleSiCampo] varchar(80) NULL,
        [visibleSiOperador] varchar(10) NULL,
        [visibleSiValor] varchar(160) NULL,
        [soloEscritorio] bit NOT NULL DEFAULT 0,
        [visible] bit NOT NULL DEFAULT 1,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiBoton] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiBoton_variante]
          CHECK ([variante] IN ('PRIMARY', 'SECONDARY', 'ACCENT', 'GOLD', 'DANGER', 'GHOST')),
        CONSTRAINT [CK_UiBoton_ambito]
          CHECK ([ambito] IN ('CABECERA', 'FILA', 'MODAL')),
        CONSTRAINT [CK_UiBoton_visibleSiOperador]
          CHECK ([visibleSiOperador] IS NULL OR [visibleSiOperador] IN ('EQ', 'NEQ', 'IN', 'TRUE', 'FALSE'))
      );
    `);

    // ── UiFiltro ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiFiltro]', 'U') IS NULL
      CREATE TABLE [ui].[UiFiltro] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [pantallaId] uniqueidentifier NOT NULL,
        [codigo] varchar(80) NOT NULL,
        [etiqueta] nvarchar(120) NOT NULL,
        [tipoControl] varchar(30) NOT NULL,
        [campoQuery] varchar(80) NOT NULL,
        [operador] varchar(15) NOT NULL DEFAULT 'EQ',
        [orden] int NOT NULL DEFAULT 0,
        [anchoPx] int NULL,
        [placeholder] nvarchar(160) NULL,
        [fuenteTipo] varchar(20) NOT NULL,
        [fuenteRef] varchar(160) NULL,
        [fuenteValorCampo] varchar(80) NULL,
        [fuenteTextoCampo] varchar(80) NULL,
        [valorPorDefecto] varchar(160) NULL,
        [dependerDeFiltroId] uniqueidentifier NULL,
        [limpiarSiNoCoincide] bit NOT NULL DEFAULT 1,
        [visible] bit NOT NULL DEFAULT 1,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiFiltro] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiFiltro_tipoControl]
          CHECK ([tipoControl] IN ('SELECT', 'SELECT_MULTIPLE', 'TEXTO', 'NUMERO', 'BOOLEAN', 'FECHA', 'RANGO_FECHA')),
        CONSTRAINT [CK_UiFiltro_operador]
          CHECK ([operador] IN ('EQ', 'LIKE', 'IN', 'BETWEEN', 'GTE', 'LTE', 'BOOLEAN')),
        CONSTRAINT [CK_UiFiltro_fuenteTipo]
          CHECK ([fuenteTipo] IN ('CATALOGO', 'MODULO', 'FUNCIONALIDAD', 'ENDPOINT', 'DEPENDIENTE')),
        CONSTRAINT [CK_UiFiltro_NoAutoDependencia]
          CHECK ([dependerDeFiltroId] IS NULL OR [dependerDeFiltroId] <> [id])
      );
    `);

    // ── UiCuerpo ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiCuerpo]', 'U') IS NULL
      CREATE TABLE [ui].[UiCuerpo] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [pantallaId] uniqueidentifier NOT NULL,
        [codigo] varchar(80) NOT NULL,
        [titulo] nvarchar(160) NULL,
        [tipo] varchar(20) NOT NULL,
        [componenteCodigo] varchar(120) NULL,
        [endpointDatos] varchar(300) NULL,
        [metodoDatos] varchar(10) NULL,
        [paginado] bit NOT NULL DEFAULT 1,
        [campoIdFila] varchar(80) NULL,
        [campoTotal] varchar(80) NULL DEFAULT 'metadata.total',
        [ordenPorDefecto] varchar(120) NULL,
        [paramsFijosJson] nvarchar(max) NULL,
        [permisoId] uniqueidentifier NULL,
        [orden] int NOT NULL DEFAULT 0,
        [esPredeterminado] bit NOT NULL DEFAULT 0,
        [visible] bit NOT NULL DEFAULT 1,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiCuerpo] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiCuerpo_tipo]
          CHECK ([tipo] IN ('TABLA', 'COMPONENTE')),
        CONSTRAINT [CK_UiCuerpo_metodoDatos]
          CHECK ([metodoDatos] IS NULL OR [metodoDatos] IN ('GET', 'POST', 'PUT', 'PATCH', 'DELETE'))
      );
    `);

    // ── UiTablaColumna ─────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiTablaColumna]', 'U') IS NULL
      CREATE TABLE [ui].[UiTablaColumna] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [cuerpoId] uniqueidentifier NOT NULL,
        [codigo] varchar(80) NOT NULL,
        [etiqueta] nvarchar(120) NOT NULL,
        [origen] varchar(20) NOT NULL,
        [campoCodigo] varchar(80) NULL,
        [lookupRef] varchar(160) NULL,
        [tipoDato] varchar(20) NOT NULL DEFAULT 'TEXTO',
        [alineacion] varchar(10) NOT NULL DEFAULT 'IZQ',
        [anchoPx] int NULL,
        [formateadorCodigo] varchar(80) NULL,
        [visible] bit NOT NULL DEFAULT 1,
        [permisoId] uniqueidentifier NULL,
        [orden] int NOT NULL DEFAULT 0,
        [activo] bit NOT NULL DEFAULT 1,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        [updated_at] datetime2 NULL,
        [deleted_at] datetime2 NULL,
        CONSTRAINT [PK_ui_UiTablaColumna] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiTablaColumna_origen]
          CHECK ([origen] IN ('INDICE', 'CAMPO', 'LOOKUP', 'ACCIONES')),
        CONSTRAINT [CK_UiTablaColumna_tipoDato]
          CHECK ([tipoDato] IN ('TEXTO', 'NUMERO', 'MONEDA', 'FECHA', 'BOOLEAN_SWITCH', 'BADGE', 'CODIGO')),
        CONSTRAINT [CK_UiTablaColumna_alineacion]
          CHECK ([alineacion] IN ('IZQ', 'CENTRO', 'DER'))
      );
    `);

    // ── UiIconoPermitido ───────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiIconoPermitido]', 'U') IS NULL
      CREATE TABLE [ui].[UiIconoPermitido] (
        [nombre] varchar(80) NOT NULL,
        [activo] bit NOT NULL DEFAULT 1,
        CONSTRAINT [PK_ui_UiIconoPermitido] PRIMARY KEY ([nombre])
      );
    `);

    // ── UiVersionConfig ────────────────────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiVersionConfig]', 'U') IS NULL
      CREATE TABLE [ui].[UiVersionConfig] (
        [id] int NOT NULL,
        [version] int NOT NULL DEFAULT 1,
        [updated_at] datetime2 NOT NULL DEFAULT getdate(),
        CONSTRAINT [PK_ui_UiVersionConfig] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiVersionConfig_singleton] CHECK ([id] = 1)
      );
    `);

    await queryRunner.query(`
      IF NOT EXISTS (SELECT 1 FROM [ui].[UiVersionConfig] WHERE [id] = 1)
        INSERT INTO [ui].[UiVersionConfig] ([id], [version], [updated_at])
        VALUES (1, 1, getdate());
    `);

    // ── UiBitacoraConfig (append-only) ─────────────────────────────────────
    await queryRunner.query(`
      IF OBJECT_ID('[ui].[UiBitacoraConfig]', 'U') IS NULL
      CREATE TABLE [ui].[UiBitacoraConfig] (
        [id] uniqueidentifier NOT NULL DEFAULT newid(),
        [entidad] varchar(40) NOT NULL,
        [registroId] nvarchar(80) NOT NULL,
        [accion] varchar(20) NOT NULL,
        [versionAnterior] nvarchar(max) NULL,
        [versionNueva] nvarchar(max) NULL,
        [usuarioId] uniqueidentifier NULL,
        [created_at] datetime2 NOT NULL DEFAULT getdate(),
        CONSTRAINT [PK_ui_UiBitacoraConfig] PRIMARY KEY ([id]),
        CONSTRAINT [CK_UiBitacoraConfig_accion]
          CHECK ([accion] IN ('INSERT', 'UPDATE', 'SOFT_DELETE'))
      );
    `);

    // ── Índices únicos filtrados y de consulta ─────────────────────────────
    const indices: Array<{
      nombre: string;
      tabla: string;
      columnas: string;
      filtro?: string;
      unico?: boolean;
    }> = [
      {
        nombre: 'UQ_UiPantalla_codigo',
        tabla: 'UiPantalla',
        columnas: '[codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'UQ_UiPantalla_menuId',
        tabla: 'UiPantalla',
        columnas: '[menuId]',
        filtro: '[menuId] IS NOT NULL AND [deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'IX_UiPantalla_menuId',
        tabla: 'UiPantalla',
        columnas: '[menuId]',
      },
      {
        nombre: 'IX_UiPantalla_activo',
        tabla: 'UiPantalla',
        columnas: '[activo]',
      },
      {
        nombre: 'UQ_UiAccion_codigo',
        tabla: 'UiAccion',
        columnas: '[codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'UQ_UiBoton_pantallaCodigo',
        tabla: 'UiBoton',
        columnas: '[pantallaId], [codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'IX_UiBoton_pantallaId',
        tabla: 'UiBoton',
        columnas: '[pantallaId]',
      },
      {
        nombre: 'IX_UiBoton_accionId',
        tabla: 'UiBoton',
        columnas: '[accionId]',
      },
      {
        nombre: 'IX_UiBoton_permisoId',
        tabla: 'UiBoton',
        columnas: '[permisoId]',
      },
      {
        nombre: 'UQ_UiFiltro_pantallaCodigo',
        tabla: 'UiFiltro',
        columnas: '[pantallaId], [codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'IX_UiFiltro_pantallaId',
        tabla: 'UiFiltro',
        columnas: '[pantallaId]',
      },
      {
        nombre: 'IX_UiFiltro_dependerDeFiltroId',
        tabla: 'UiFiltro',
        columnas: '[dependerDeFiltroId]',
      },
      {
        nombre: 'UQ_UiCuerpo_pantallaCodigo',
        tabla: 'UiCuerpo',
        columnas: '[pantallaId], [codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'IX_UiCuerpo_pantallaId',
        tabla: 'UiCuerpo',
        columnas: '[pantallaId]',
      },
      {
        nombre: 'IX_UiCuerpo_permisoId',
        tabla: 'UiCuerpo',
        columnas: '[permisoId]',
      },
      {
        nombre: 'UQ_UiTablaColumna_cuerpoCodigo',
        tabla: 'UiTablaColumna',
        columnas: '[cuerpoId], [codigo]',
        filtro: '[deleted_at] IS NULL',
        unico: true,
      },
      {
        nombre: 'IX_UiTablaColumna_cuerpoId',
        tabla: 'UiTablaColumna',
        columnas: '[cuerpoId]',
      },
      {
        nombre: 'IX_UiTablaColumna_permisoId',
        tabla: 'UiTablaColumna',
        columnas: '[permisoId]',
      },
      {
        nombre: 'IX_UiBitacoraConfig_registroId',
        tabla: 'UiBitacoraConfig',
        columnas: '[registroId]',
      },
      {
        nombre: 'IX_UiBitacoraConfig_usuarioId',
        tabla: 'UiBitacoraConfig',
        columnas: '[usuarioId]',
      },
      {
        nombre: 'IX_UiBitacoraConfig_created_at',
        tabla: 'UiBitacoraConfig',
        columnas: '[created_at]',
      },
      {
        nombre: 'IX_UiBitacoraConfig_entidad',
        tabla: 'UiBitacoraConfig',
        columnas: '[entidad]',
      },
    ];

    for (const indice of indices) {
      const unico = indice.unico ? 'UNIQUE ' : '';
      const filtro = indice.filtro ? ` WHERE ${indice.filtro}` : '';
      await queryRunner.query(`
        IF NOT EXISTS (
          SELECT 1 FROM sys.indexes
          WHERE name = '${indice.nombre}'
            AND object_id = OBJECT_ID('[ui].[${indice.tabla}]')
        )
        CREATE ${unico}INDEX [${indice.nombre}]
          ON [ui].[${indice.tabla}] (${indice.columnas})${filtro};
      `);
    }

    // ── Llaves foráneas (todas NO ACTION) ──────────────────────────────────
    const foreignKeys: Array<{
      nombre: string;
      tabla: string;
      columna: string;
      referencia: string;
      columnaReferencia?: string;
    }> = [
      {
        nombre: 'FK_UiPantalla_Menu',
        tabla: 'UiPantalla',
        columna: 'menuId',
        referencia: '[auth].[Menu]',
      },
      {
        nombre: 'FK_UiBoton_Pantalla',
        tabla: 'UiBoton',
        columna: 'pantallaId',
        referencia: '[ui].[UiPantalla]',
      },
      {
        nombre: 'FK_UiBoton_Accion',
        tabla: 'UiBoton',
        columna: 'accionId',
        referencia: '[ui].[UiAccion]',
      },
      {
        nombre: 'FK_UiBoton_Permiso',
        tabla: 'UiBoton',
        columna: 'permisoId',
        referencia: '[auth].[Permiso]',
      },
      {
        nombre: 'FK_UiFiltro_Pantalla',
        tabla: 'UiFiltro',
        columna: 'pantallaId',
        referencia: '[ui].[UiPantalla]',
      },
      {
        nombre: 'FK_UiFiltro_Dependiente',
        tabla: 'UiFiltro',
        columna: 'dependerDeFiltroId',
        referencia: '[ui].[UiFiltro]',
      },
      {
        nombre: 'FK_UiCuerpo_Pantalla',
        tabla: 'UiCuerpo',
        columna: 'pantallaId',
        referencia: '[ui].[UiPantalla]',
      },
      {
        nombre: 'FK_UiCuerpo_Permiso',
        tabla: 'UiCuerpo',
        columna: 'permisoId',
        referencia: '[auth].[Permiso]',
      },
      {
        nombre: 'FK_UiTablaColumna_Cuerpo',
        tabla: 'UiTablaColumna',
        columna: 'cuerpoId',
        referencia: '[ui].[UiCuerpo]',
      },
      {
        nombre: 'FK_UiTablaColumna_Permiso',
        tabla: 'UiTablaColumna',
        columna: 'permisoId',
        referencia: '[auth].[Permiso]',
      },
      {
        nombre: 'FK_UiBitacoraConfig_Usuario',
        tabla: 'UiBitacoraConfig',
        columna: 'usuarioId',
        referencia: '[auth].[Usuario]',
      },
    ];

    for (const fk of foreignKeys) {
      await queryRunner.query(`
        IF NOT EXISTS (
          SELECT 1 FROM sys.foreign_keys
          WHERE name = '${fk.nombre}'
            AND parent_object_id = OBJECT_ID('[ui].[${fk.tabla}]')
        )
        ALTER TABLE [ui].[${fk.tabla}]
          ADD CONSTRAINT [${fk.nombre}]
          FOREIGN KEY ([${fk.columna}])
          REFERENCES ${fk.referencia} ([id])
          ON DELETE NO ACTION ON UPDATE NO ACTION;
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tablas = [
      'UiBitacoraConfig',
      'UiVersionConfig',
      'UiIconoPermitido',
      'UiTablaColumna',
      'UiCuerpo',
      'UiFiltro',
      'UiBoton',
      'UiAccion',
      'UiPantalla',
    ];

    for (const tabla of tablas) {
      await queryRunner.query(`
        IF OBJECT_ID('[ui].[${tabla}]', 'U') IS NOT NULL
          DROP TABLE [ui].[${tabla}];
      `);
    }
  }
}
