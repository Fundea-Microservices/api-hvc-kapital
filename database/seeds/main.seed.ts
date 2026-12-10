/**
 * main.seed.ts — Idempotent data seeder for hvc-kapital API.
 *
 * SAST-compliant: NO hardcoded credentials or secrets.
 * All sensitive values are read from process.env.
 *
 * Usage:
 *   npx ts-node -r tsconfig-paths/register database/seeds/main.seed.ts
 *
 * Safe to run multiple times — each insert is guarded by an existence check.
 * Data matches database/scripts/Primera Migracion.sql for historical dumps;
 * this file is the source of truth for new environments.
 */

import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { hashAuthCode } from 'src/common/crypto/hash-auth-code';

// ─── Entities ────────────────────────────────────────────────────────────────
import {
  Rol, Menu, Acceso, Sucursal, Puesto, Usuario,
  Permiso, PermisoRol, PermisoUsuario, Config, Keys, TipoUsuario,
  Modulo, Funcionalidad,   Catalogo, CatalogoOpciones,
  ConfigGeneral, BitacoraConfigGeneral, BitacoraAutorizacion,
  PuestoOrganizacional,
  UiPantalla, UiAccion, UiBoton, UiFiltro, UiCuerpo, UiTablaColumna,
  UiIconoPermitido, UiVersionConfig,
  allEntities,
} from '../entities';

// ─── Seed UUIDs (deterministic for idempotency) ─────────────────────────────
/**
 * LIMITACIÓN al agregar un UUID nuevo:
 * class-validator (@IsUUID('all')) y ParseUUIDPipe exigen RFC 4122, no cualquier
 * uniqueidentifier de SQL Server. El valor debe cumplir:
 *   - formato 8-4-4-4-12 hexadecimal
 *   - versión (primer nibble del 3.er bloque) entre 1 y 8
 *   - variante (primer nibble del 4.º bloque) 8, 9, A o B
 * Generar con crypto.randomUUID() / uuid v4 / NEWID(); no usar secuencias hex
 * tipo A1B2C3D4-5E6F-7A8B-.... Verificar con isUUID(id, 'all') antes de commitear.
 */
const IDS = {
  // Roles
  rolAdmin: 'E6E4B01C-5E2B-4D59-9A8E-6BFB8D32D7A1',
  rolOperador: '3F46A1F3-1B4D-4B28-BC23-6F1C7AB9E67D',
  rolInvitado: '9A7317F7-2B7C-45B2-99E1-47C61A6D8A5F',

  // Sucursales
  sucursalGeneral: 'B1D2C3E4-5F6A-4B7C-8D9E-0A1B2C3D4E5F',
  sucursalCentral: 'F6C3D363-54A2-4396-8BB3-86CB377236E9',

  // Puestos
  puestoAdmin: 'C2E3D4F5-6A7B-4C8D-9E0F-1A2B3C4D5E6F',
  puestoAdminGeneral: '1BC05894-A92B-41C5-97A2-9DFABCF7D852',

  // Usuarios
  userAdmin: 'C8B570F3-91BC-4C39-BF6F-7A5EE4AF02C8',
  userAdmin1: '4A7E5179-48BF-4A45-8A5F-27E276AF1756',

  // Menús
  menuConfig: 'A328A6C4-BF37-4E9C-8619-D27F83C7E6EC',
  menuUsuarios: '49B66F96-FF63-4CB9-B0E3-D3C0048E2A44',
  menuRoles: 'FD4290C9-DCCB-41C5-90A1-2D0A0D1381A4',
  menuMenus: 'F42F0E87-0C7C-4C12-8B4A-0197FE19BC9F',
  menuAccesos: '5F3C574F-6ED8-4512-BB78-E18409F1E160',
  menuConfiguraciones: 'E17C1D08-FF07-4C96-B4F4-9295D4C9893C',
  menuPuestos: '3F9D5B1B-0C57-4F60-982D-1C1A6B998C37',
  menuSucursales: 'F47AC10B-58CC-4372-A567-0E02B2C3D479',
  menuPermisos: '31DF4276-B38D-4AC8-9270-2466E509B3D9',
  menuPermisosRol: 'B584C48D-C624-403A-9743-DB10D38B86F7',
  menuBitacora: 'C810A11B-4E38-4A12-9A92-99810A2B3C4D',
  menuPermisosUsuario: 'B7E2F4A9-3C6D-4E8A-9F1B-2D5A7C3E8F60',
  menuCarousel: '8306A2DF-A561-4D7D-BCDF-D0A26AD4BF6A',
  // Permisos
  permisoUsrCrear: '8A57A8A0-6899-4EAF-97A9-CC5AB854A716',
  permisoUsrEditar: 'D4B7E9F1-3A2C-4E8B-9F5D-1C7A2B6E8D03',
  permisoUsrEliminar: 'F1C2A8D5-9E4B-4D7F-A3C6-5B8D2E7F4A19',
  permisoUsrResetClave: 'B6E3F7A2-1D5C-4A9E-8B4F-7C2D9E5A6B84',
  permisoBitacora: 'F5A912C8-B1F3-4A59-8132-E8B6D19C4A21',
  permisoPermUsuario: 'A3D7E2B1-5F8C-4A6E-9D3B-1C4E7F2A8D50',
  // Permiso Roles
  permisoRolCrear: 'B1A2C3D4-5E6F-7A8B-9C0D-1E2F3A4B5C6D',
  permisoRolEditar: '42C8C072-7D7A-4AD7-9FA1-5B905848F1B6',
  permisoRolEliminar: 'D5DA0A5E-F462-42A6-B3E0-5BBE600275BF',
  // Permiso Menús
  permisoMenuCrear: 'E7948898-BFCE-451B-9A10-54666A7046EE',
  permisoMenuEditar: '3856F3EE-238A-4008-89D6-48D1833B6C38',
  permisoMenuEliminar: '55854A2E-E830-46EE-92ED-984070D7D6F5',
  // Permiso Accesos
  permisoAccesoCrear: '66B479EA-FCCA-4304-AF10-092B81D03688',
  permisoAccesoEditar: 'C7B90EFB-0B0A-40A9-A0DB-6D31DF6DCAE5',
  permisoAccesoEliminar: 'A945BF86-1FB5-4804-968C-0996FB7FB1EC',
  permisoAccesoOrdenar: 'FCDC9E5D-11A5-46CB-8C6F-97C7636A7002',
  // Permiso Puestos
  permisoPuestoCrear: 'E0D1F2A3-4B5C-6D7E-8F90-A1B2C3D4E5F6',
  permisoPuestoEditar: 'F1E2A3B4-5C6D-7E8F-90A1-B2C3D4E5F6A7',
  permisoPuestoEliminar: 'A2F3B4C5-6D7E-8F90-A1B2-C3D4E5F6A7B8',
  // Permiso Sucursales
  permisoSucursalCrear: '55B50D7B-EA36-4AC0-BE86-8ECB5750D543',
  permisoSucursalEditar: '5CEF5A2C-1405-4ADA-A94E-53A5A9F662D0',
  permisoSucursalEliminar: '8E5F70EA-DABA-45D4-9FD3-92F316021A12',
  // Permiso Configuración
  permisoConfigCrear: '978FA3C6-31DC-483A-8436-42FBC6D3D10A',
  permisoConfigEditar: 'C6E2AFCC-8928-4FC7-A9F4-D0A8E132EE75',
  permisoConfigEliminar: 'E93A5C09-EF5B-4D78-AC67-002C36A190C8',
  // Permiso API Keys
  permisoApiKeyCrear: 'C3962717-4A95-4E3C-9D49-831375E9541B',
  permisoApiKeyEditar: 'C0B1D2E3-4E5F-6A7B-8C9D-0E1F2A3B4C5D',
  permisoApiKeyEliminar: 'D1C2E3F4-5F6A-7B8C-9D0E-1F2A3B4C5D6E',
  // Permiso Permisos (catálogo)
  permisoPermCrear: 'C02DCCBF-8B8A-4C22-984B-825A1A97F1FA',
  permisoPermEditar: '5C467F5F-B50C-449E-8A98-B5440F4BDC70',
  permisoPermEliminar: '0EBE0675-5722-4695-9A33-882DC3F6445E',
  // Permiso Permiso-Rol
  permisoPermRolCrear: '23AC2EA7-B3B7-44FB-8A5B-9A59E8982970',
  permisoPermRolEliminar: '6FDC3CCE-6D58-4940-A95C-B04A30ADABA9',
  // Permiso Permiso-Usuario (asignaciones directas)
  permisoPermUsrCrear: '9F2C4B6A-1D3E-4A7B-8C5F-6E0D2A9B1C37',
  permisoPermUsrEditar: '88C68740-FB5E-4E7E-A66F-0F323C6F6C27',
  permisoPermUsrEliminar: '49D7EA10-2CC3-4EA9-BC38-62B10616BB25',
  // Permiso Bitácora (eliminar)
  permisoBitacoraEliminar: 'B7D923ED-F701-4F60-A180-25A5F7641012',
  // Permiso Carousel
  permisoCarouselCrear: '852662E6-8C37-40E1-AA7C-D85965F493B5',
  permisoCarouselEditar: 'F627D50E-FFF1-49A9-9ADE-13C0DD6DB510',
  permisoCarouselEliminar: 'A8C581B4-F433-4474-89F5-B5EF0FD5A387',
  // Permiso Tipos de usuario
  permisoTipoUsuarioCrear: 'B9B66EB1-B0F3-4292-9CAC-958A0A77F7ED',
  permisoTipoUsuarioEditar: 'D84AB967-61FE-4879-94DC-D3B773872298',
  permisoTipoUsuarioEliminar: '18C26839-B311-426C-BB61-42FFA14ACE5D',
  // Permisos de dominios maestros
  permisoCatalogoCrear: '7D2290C7-223B-4BEA-B81A-3616108012ED',
  permisoCatalogoEditar: 'EEB44328-76D0-4EB8-A80E-E16768FB54E9',
  permisoCatalogoEliminar: 'E8423A82-1DDE-4DB6-9BAB-85010BC25C4F',
  // Configuración General y su bitácora
  configGeneral: 'E6A621FF-7CBD-47A5-8D4D-3538219C6756',
  bitacoraConfigGeneralSeed: '0273877E-16CC-4A56-AD10-416D9E1553A0',
  // Permisos de configuración general
  permisoConfigGeneralLeer: '9342A12D-D626-404F-B356-12CB08DA4636',
  permisoConfigGeneralEditar: 'F7B3D87F-4BCC-416F-8F8C-2BD4B3DA1539',
  permisoBitacoraConfigGeneralLeer: '3754C68A-E52F-4C8A-8DF9-B2D0761153C0',
  // Tipos de usuario
  tipoUsuarioInversor: '541DE9AC-3B27-4A12-81CF-B2FD83AA6EC7',
  tipoUsuarioEmpleado: '8D05BA77-F377-418D-A475-07B0B9603454',
  // Dominios maestros
  catalogoCasaCentral: '338AF03F-86F6-4534-93E7-4F954D647C34',
  catalogoPais: '141E2DF2-F4C4-42CC-B46F-56677E1E4423',
  catalogoMoneda: 'A3E8F75D-06EA-4799-AE44-22B6DFF390CE',
  catalogoDepartamento: 'F47E32F2-27CA-4D38-92F4-ABEC48F42E9B',
  catalogoMunicipio: 'D6DE5B10-8F3C-45BA-883D-67EFE6F8AA5F',
  catalogoTipoDocumento: '304F7F08-CAFE-49DE-905E-46AEC0F4E53B',
  // Estructura organizacional
  catalogoAreaUnidad: 'C6641250-5FAB-405D-A7C5-82FC3B5706E1',
  catalogoNivelJerarquico: '492F8042-1586-4EB7-8FAC-56304D1623F0',
  catalogoTipoLinea: 'FFFA72A6-4003-42B5-B12A-DABD7A1F967A',
  permisoEstructuraLeer: '3BEAB967-C093-43B3-A3D3-44505AF4C6CA',
  permisoEstructuraCrear: '1832284E-FF13-4217-85D2-C23D1D0B717F',
  permisoEstructuraEditar: 'AF4527E9-5F6A-40E3-9629-395A7F423037',
  permisoEstructuraEliminar: '0B74931A-C804-485B-B75D-4835D6CE9279',
  // Dominios maestros (valores) — Casa Central
  opcionCasaCentral001: '6D86227B-027D-4CA0-A8E5-F1826FE4A66C',
  opcionCasaCentral002: '24EB4B06-EEF3-4B85-91FF-6E30CEC61F4A',
  opcionCasaCentral003: '7A50356B-863E-4C5A-B05C-0C1D62283FB9',
  opcionCasaCentral004: '8C22F46A-160C-4488-834C-B45FD111566E',
  opcionCasaCentral005: '731B5523-8E5F-4DFA-97C0-30C19F7B1076',
  // Dominios maestros (valores) — País
  opcionPaisGT: '5D6C59C0-1F45-4688-9A74-21DF77686628',
  opcionPaisSV: '0AAD7B4C-5495-4EE0-8699-3B4FE9DB94C4',
  opcionPaisHN: '5DF4365B-FD3F-4339-AB54-DB9E10FCB665',
  opcionPaisCR: '4115365E-8622-4CA2-9C84-ED734EEF4F37',
  opcionPaisPA: '90BED78D-43BF-41FF-B972-2078BC2F31B9',
  opcionPaisUS: '9C146148-B3B2-434C-B3EC-10ED7FC27A18',
  // Dominios maestros (valores) — Moneda
  opcionMonedaGTQ: 'F8128526-21B7-46F2-898F-80680B6B6F96',
  opcionMonedaUSD: 'E75ADF97-6A40-4793-BF12-A3533C346B71',
  opcionMonedaEUR: 'FC901614-3ACC-464E-BEB6-3EF60D573838',
  // Dominios maestros (valores) — Tipo de documento
  opcionTipoDocumentoDPI: '8E690881-9552-4279-8BB3-725B8C37572A',
  opcionTipoDocumentoPasaporte: 'E6090A4A-25A8-4E7D-9B08-973EE3C30285',
  opcionTipoDocumentoNit: 'F33B548E-48C8-4E45-8F2E-2C46FF71FDA7',
  // Config AGREGAR METODO AUTENTICACION POR DEFAULT.
  configDiasClave: 'ED737CE7-A1CD-4E83-8A77-F177DAFA0300',
  configMetodoAuthDefault: 'A1B2C3D4-E5F6-7A8B-9C0D-1E2F3A4B5C6D',
  configRolDefault: '20DCF45E-E39E-4647-BB07-F25C4F30A7C1',
  // Keys
  keysIntegracion: 'E90F144E-2EB4-4B98-9A52-40440BF19146',
  // ─── Frontend dinámico (esquema ui) ───
  permisoUiConfigLeer: '5A1E7C30-9B42-4D68-8F17-C2A94B0D6E53',
  permisoUiConfigCrear: '6B2F8D41-AC53-4E79-9A28-D3BA5C1E7F64',
  permisoUiConfigEditar: '7C309E52-BD64-4F8A-AB39-E4CB6D2F8A75',
  permisoUiConfigEliminar: '8D41AF63-CE75-4A9B-BC4A-F5DC7E309B86',
  permisoCatalogoLeer: '9E52B074-DF86-4BAC-8D5B-A6ED8F41AC97',
  uiPantallaCatalogos: 'A063C185-E097-4CBD-9E6C-B7FE9052BDA8',
  uiAccionAbrirCatalogo: 'B174D296-F1A8-4DCE-AF7D-C80FA163CEB9',
  uiAccionEditarCatalogo: 'C285E3A7-02B9-4EDF-8A8E-D91FB274DFCA',
  uiAccionEliminarCatalogo: 'D396F4B8-13CA-4FE0-9B9F-EA20C385EADB',
  uiBotonNuevo: 'E4A705C9-24DB-40F1-8CA0-FB31D496FBEC',
  uiBotonEditar: 'F5B816DA-35EC-41A2-9DB1-0C42E5A70CFD',
  uiBotonEliminar: '06C927EB-46FD-42B3-8EC2-1D53F6B81DAE',
  uiFiltroBuscar: '17DA38FC-570E-43C4-9FD3-2E6407C92EBF',
  uiCuerpoPrincipal: '28EB490D-681F-44D5-A0E4-3F7518DA3FC0',
  uiColCodigo: '39FC5A1E-792A-45E6-B1F5-408629EB40D1',
  uiColNombre: '4A0D6B2F-8A3B-46F7-8206-51973AFC51E2',
  uiColDescripcion: '5B1E7C30-9B4C-47A8-9317-62A84B0D62F3',
  uiColActivo: '6C2F8D41-AC5D-48B9-A428-73B95C1E7304',
  menuCatalogos: '11A72E77-C68D-4BB9-B206-D08FF31FE386',
} as const;

// ─── Menu seed data (color = 'white' per SQL) ──────────────────────────────
const MENUS = [
  { id: IDS.menuConfig, label: 'Configuración', descripcion: 'Configuración de roles, usuarios, menús y accesos', pathApp: 'config', pathWeb: '/config', icono: 'settings', color: 'white', principal: true, parentMenuId: null as string | null, orden: 1 },
  { id: IDS.menuUsuarios, label: 'Usuarios', descripcion: 'Manejo de usuarios', pathApp: '/config/usuarios', pathWeb: '/config/usuarios', icono: 'circle-user-round', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 1 },
  { id: IDS.menuRoles, label: 'Roles', descripcion: 'Manejo de roles', pathApp: '/config/roles', pathWeb: '/config/roles', icono: 'user-check', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 2 },
  { id: IDS.menuMenus, label: 'Menus', descripcion: 'Manejo de los menús', pathApp: '/config/menus', pathWeb: '/config/menus', icono: 'menu', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 3 },
  { id: IDS.menuAccesos, label: 'Accesos', descripcion: 'Manejo de los accesos por rol', pathApp: '/config/accesos', pathWeb: '/config/accesos', icono: 'user-lock', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 4 },
  { id: IDS.menuConfiguraciones, label: 'Configuraciones', descripcion: 'Variables generales', pathApp: '/config/general', pathWeb: '/config/general', icono: 'settings', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 5 },
  { id: IDS.menuPuestos, label: 'Puestos', descripcion: 'Puestos de los usuarios', pathApp: '/config/puestos', pathWeb: '/config/puestos', icono: 'users', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 6 },
  { id: IDS.menuSucursales, label: 'Sucursales', descripcion: 'Sucursales', pathApp: '/config/sucursales', pathWeb: '/config/sucursales', icono: 'store', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 7 },
  { id: IDS.menuPermisos, label: 'Permisos', descripcion: 'Permisos', pathApp: '/config/permisos', pathWeb: '/config/permisos', icono: 'lock', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 8 },
  { id: IDS.menuPermisosRol, label: 'Permisos - Rol', descripcion: 'Permisos por rol', pathApp: '/config/permisos-rol', pathWeb: '/config/permisos-rol', icono: 'lock', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 9 },
  { id: IDS.menuBitacora, label: 'Bitácora', descripcion: 'Bitácora de autorizaciones y auditoría de peticiones', pathApp: '/config/bitacora', pathWeb: '/config/bitacora', icono: 'clipboard-list', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 10 },
  { id: IDS.menuPermisosUsuario, label: 'Permisos - Usuario', descripcion: 'Asignación de permisos directos a usuarios', pathApp: '/config/permisos-usuario', pathWeb: '/config/permisos-usuario', icono: 'shield-check', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 11 },
  { id: IDS.menuCatalogos, label: 'Catálogos Maestros', descripcion: 'Catálogos maestros del sistema y sus opciones', pathApp: '/config/catalogos', pathWeb: '/config/catalogos', icono: 'database', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 12 },
  { id: IDS.menuCarousel, label: 'Carrusel', descripcion: 'Noticias y promociones del carrusel de la web y la app', pathApp: '/config/carousel', pathWeb: '/config/carousel', icono: 'images', color: 'white', principal: false, parentMenuId: IDS.menuConfig as string | null, orden: 13 },
];

// ─── Access seed data (all for admin role) ───────────────────────────────────
const ACCESOS_ADMIN = [
  { id: '99B437EF-0721-4F09-A20B-CEEA6138C321', ordenMenu: 1, menuId: IDS.menuConfig, mainMenuId: undefined as string | undefined },
  { id: '2EE85342-7641-4E5A-BC4A-9ED84F341C5C', ordenMenu: 1, menuId: IDS.menuUsuarios, mainMenuId: IDS.menuConfig },
  { id: '43C75BA9-6CBC-4E74-98F9-3584CA5819E8', ordenMenu: 2, menuId: IDS.menuRoles, mainMenuId: IDS.menuConfig },
  { id: 'FAA681A2-0028-44FF-99AD-363F651CF3C9', ordenMenu: 3, menuId: IDS.menuMenus, mainMenuId: IDS.menuConfig },
  { id: '93BF8560-4E82-4796-9273-42C014F525A8', ordenMenu: 4, menuId: IDS.menuAccesos, mainMenuId: IDS.menuConfig },
  { id: 'B88EF61A-2C6A-4A66-BBE9-28AFC0D91E3A', ordenMenu: 5, menuId: IDS.menuConfiguraciones, mainMenuId: IDS.menuConfig },
  { id: 'DCD5D1CA-DDC1-4E98-899F-8C934BBD56BB', ordenMenu: 6, menuId: IDS.menuPuestos, mainMenuId: IDS.menuConfig },
  { id: '6A3EF19B-1233-4A27-838C-7ACDF59482A2', ordenMenu: 7, menuId: IDS.menuSucursales, mainMenuId: IDS.menuConfig },
  { id: '6DC1B85D-67D0-40CA-895C-43727DD9EF4B', ordenMenu: 8, menuId: IDS.menuPermisos, mainMenuId: IDS.menuConfig },
  { id: 'D20302E9-6D33-47C7-8162-63E68AD5E64F', ordenMenu: 9, menuId: IDS.menuPermisosRol, mainMenuId: IDS.menuConfig },
  { id: '0E094E59-6952-4FC6-8A1B-CEFD3533948A', ordenMenu: 10, menuId: IDS.menuBitacora, mainMenuId: IDS.menuConfig },
  { id: 'F2E8D4C7-1A3B-4E5F-9C6D-8B2A7D1E4F30', ordenMenu: 11, menuId: IDS.menuPermisosUsuario, mainMenuId: IDS.menuConfig },
  { id: '780EA2E4-2D6B-43AB-BDE0-8D44A02C90E3', ordenMenu: 13, menuId: IDS.menuCarousel, mainMenuId: IDS.menuConfig },
  { id: '7B0F3A15-6C8D-4E2A-8B9F-1D4C6A8E0F27', ordenMenu: 12, menuId: IDS.menuCatalogos, mainMenuId: IDS.menuConfig },
];

// ─── Permission seed data ────────────────────────────────────────────────────
const PERMISOS = [
  // Permisos de usuarios
  { id: IDS.permisoUsrCrear, codigo: 'USR_CREAR', modulo: 'usuarios', accion: 'CREAR', descripcion: 'Permite crear nuevos usuarios', requires_auth: true },
  { id: IDS.permisoUsrEditar, codigo: 'USR_EDITAR', modulo: 'usuarios', accion: 'EDITAR', descripcion: 'Permite editar usuarios existentes', requires_auth: true },
  { id: IDS.permisoUsrEliminar, codigo: 'USR_ELIMINAR', modulo: 'usuarios', accion: 'ELIMINAR', descripcion: 'Permite eliminar usuarios del sistema', requires_auth: true },
  { id: IDS.permisoUsrResetClave, codigo: 'USR_RESET_CLAVE', modulo: 'usuarios', accion: 'RESET_CLAVE', descripcion: 'Permite restablecer la contraseña de un usuario sin clave anterior', requires_auth: true },
  // Permiso de bitácora
  { id: IDS.permisoBitacora, codigo: 'BIT_LEER', modulo: 'Bitacora', accion: 'LEER', descripcion: 'Permite visualizar la bitácora de auditoría y autorizaciones', requires_auth: false },
  // Permiso de permisos-usuario
  { id: IDS.permisoPermUsuario, codigo: 'PERM_USR_LEER', modulo: 'PermisosUsuario', accion: 'LEER', descripcion: 'Permite visualizar la asignación de permisos directos a usuarios', requires_auth: false },
  // ─── Permisos de Roles ───
  { id: IDS.permisoRolCrear, codigo: 'ROL_CREAR', modulo: 'Roles', accion: 'CREAR', descripcion: 'Permite crear nuevos roles en el sistema', requires_auth: true },
  { id: IDS.permisoRolEditar, codigo: 'ROL_EDITAR', modulo: 'Roles', accion: 'EDITAR', descripcion: 'Permite editar roles existentes', requires_auth: true },
  { id: IDS.permisoRolEliminar, codigo: 'ROL_ELIMINAR', modulo: 'Roles', accion: 'ELIMINAR', descripcion: 'Permite eliminar roles del sistema', requires_auth: true },
  // ─── Permisos de Menús ───
  { id: IDS.permisoMenuCrear, codigo: 'MENU_CREAR', modulo: 'Menus', accion: 'CREAR', descripcion: 'Permite crear nuevas entradas de menú', requires_auth: true },
  { id: IDS.permisoMenuEditar, codigo: 'MENU_EDITAR', modulo: 'Menus', accion: 'EDITAR', descripcion: 'Permite editar entradas de menú existentes', requires_auth: true },
  { id: IDS.permisoMenuEliminar, codigo: 'MENU_ELIMINAR', modulo: 'Menus', accion: 'ELIMINAR', descripcion: 'Permite eliminar entradas de menú', requires_auth: true },
  // ─── Permisos de Accesos ───
  { id: IDS.permisoAccesoCrear, codigo: 'ACCESO_CREAR', modulo: 'Accesos', accion: 'CREAR', descripcion: 'Permite crear accesos de menú por rol', requires_auth: true },
  { id: IDS.permisoAccesoEditar, codigo: 'ACCESO_EDITAR', modulo: 'Accesos', accion: 'EDITAR', descripcion: 'Permite editar accesos de menú por rol', requires_auth: true },
  { id: IDS.permisoAccesoEliminar, codigo: 'ACCESO_ELIMINAR', modulo: 'Accesos', accion: 'ELIMINAR', descripcion: 'Permite eliminar accesos de menú por rol', requires_auth: true },
  { id: IDS.permisoAccesoOrdenar, codigo: 'ACCESO_ORDENAR', modulo: 'Accesos', accion: 'ORDENAR', descripcion: 'Permite reordenar accesos de menú por drag-and-drop dentro de la misma rama', requires_auth: true },
  // ─── Permisos de Puestos ───
  { id: IDS.permisoPuestoCrear, codigo: 'PUESTO_CREAR', modulo: 'Puestos', accion: 'CREAR', descripcion: 'Permite crear nuevos puestos de trabajo', requires_auth: true },
  { id: IDS.permisoPuestoEditar, codigo: 'PUESTO_EDITAR', modulo: 'Puestos', accion: 'EDITAR', descripcion: 'Permite editar puestos de trabajo existentes', requires_auth: true },
  { id: IDS.permisoPuestoEliminar, codigo: 'PUESTO_ELIMINAR', modulo: 'Puestos', accion: 'ELIMINAR', descripcion: 'Permite eliminar puestos de trabajo', requires_auth: true },
  // ─── Permisos de Sucursales ───
  { id: IDS.permisoSucursalCrear, codigo: 'SUCURSAL_CREAR', modulo: 'Sucursales', accion: 'CREAR', descripcion: 'Permite crear nuevas sucursales', requires_auth: true },
  { id: IDS.permisoSucursalEditar, codigo: 'SUCURSAL_EDITAR', modulo: 'Sucursales', accion: 'EDITAR', descripcion: 'Permite editar sucursales existentes', requires_auth: true },
  { id: IDS.permisoSucursalEliminar, codigo: 'SUCURSAL_ELIMINAR', modulo: 'Sucursales', accion: 'ELIMINAR', descripcion: 'Permite eliminar sucursales', requires_auth: true },
  // ─── Permisos de Configuración ───
  { id: IDS.permisoConfigCrear, codigo: 'CONFIG_CREAR', modulo: 'Configuracion', accion: 'CREAR', descripcion: 'Permite crear parámetros de configuración', requires_auth: true },
  { id: IDS.permisoConfigEditar, codigo: 'CONFIG_EDITAR', modulo: 'Configuracion', accion: 'EDITAR', descripcion: 'Permite editar parámetros de configuración', requires_auth: true },
  { id: IDS.permisoConfigEliminar, codigo: 'CONFIG_ELIMINAR', modulo: 'Configuracion', accion: 'ELIMINAR', descripcion: 'Permite eliminar parámetros de configuración', requires_auth: true },
  // ─── Permisos de API Keys ───
  { id: IDS.permisoApiKeyCrear, codigo: 'APIKEY_CREAR', modulo: 'ApiKeys', accion: 'CREAR', descripcion: 'Permite registrar nuevas llaves de API', requires_auth: true },
  { id: IDS.permisoApiKeyEditar, codigo: 'APIKEY_EDITAR', modulo: 'ApiKeys', accion: 'EDITAR', descripcion: 'Permite editar llaves de API existentes', requires_auth: true },
  { id: IDS.permisoApiKeyEliminar, codigo: 'APIKEY_ELIMINAR', modulo: 'ApiKeys', accion: 'ELIMINAR', descripcion: 'Permite eliminar llaves de API', requires_auth: true },
  // ─── Permisos de Permisos (catálogo) ───
  { id: IDS.permisoPermCrear, codigo: 'PERM_CREAR', modulo: 'Permisos', accion: 'CREAR', descripcion: 'Permite crear nuevos permisos en el catálogo', requires_auth: true },
  { id: IDS.permisoPermEditar, codigo: 'PERM_EDITAR', modulo: 'Permisos', accion: 'EDITAR', descripcion: 'Permite editar permisos existentes en el catálogo', requires_auth: true },
  { id: IDS.permisoPermEliminar, codigo: 'PERM_ELIMINAR', modulo: 'Permisos', accion: 'ELIMINAR', descripcion: 'Permite eliminar permisos del catálogo', requires_auth: true },
  // ─── Permisos de Permiso-Rol ───
  { id: IDS.permisoPermRolCrear, codigo: 'PERM_ROL_CREAR', modulo: 'PermisosRol', accion: 'CREAR', descripcion: 'Permite asignar permisos a roles', requires_auth: true },
  { id: IDS.permisoPermRolEliminar, codigo: 'PERM_ROL_ELIMINAR', modulo: 'PermisosRol', accion: 'ELIMINAR', descripcion: 'Permite revocar permisos de roles', requires_auth: true },
  // ─── Permisos de Permiso-Usuario (asignaciones directas) ───
  { id: IDS.permisoPermUsrCrear, codigo: 'PERM_USR_CREAR', modulo: 'PermisosUsuario', accion: 'CREAR', descripcion: 'Permite asignar permisos directos a usuarios', requires_auth: true },
  { id: IDS.permisoPermUsrEditar, codigo: 'PERM_USR_EDITAR', modulo: 'PermisosUsuario', accion: 'EDITAR', descripcion: 'Permite actualizar asignaciones de permisos directas a usuarios', requires_auth: true },
  { id: IDS.permisoPermUsrEliminar, codigo: 'PERM_USR_ELIMINAR', modulo: 'PermisosUsuario', accion: 'ELIMINAR', descripcion: 'Permite revocar permisos directos de usuarios', requires_auth: true },
  // ─── Permiso de Bitácora (eliminar) ───
  { id: IDS.permisoBitacoraEliminar, codigo: 'BIT_ELIMINAR', modulo: 'Bitacora', accion: 'ELIMINAR', descripcion: 'Permite eliminar registros de la bitácora de auditoría', requires_auth: true },
  // ─── Permisos de Carousel ───
  { id: IDS.permisoCarouselCrear, codigo: 'CAROUSEL_CREAR', modulo: 'Carousel', accion: 'CREAR', descripcion: 'Permite crear elementos del carrusel', requires_auth: false },
  { id: IDS.permisoCarouselEditar, codigo: 'CAROUSEL_EDITAR', modulo: 'Carousel', accion: 'EDITAR', descripcion: 'Permite editar elementos del carrusel', requires_auth: false },
  { id: IDS.permisoCarouselEliminar, codigo: 'CAROUSEL_ELIMINAR', modulo: 'Carousel', accion: 'ELIMINAR', descripcion: 'Permite eliminar (soft-delete) elementos del carrusel', requires_auth: false },
  // ─── Permisos de Tipos de usuario ───
  { id: IDS.permisoTipoUsuarioCrear, codigo: 'TIPO_USUARIO_CREAR', modulo: 'TiposUsuario', accion: 'CREAR', descripcion: 'Permite crear tipos de usuario', requires_auth: false },
  { id: IDS.permisoTipoUsuarioEditar, codigo: 'TIPO_USUARIO_EDITAR', modulo: 'TiposUsuario', accion: 'EDITAR', descripcion: 'Permite editar tipos de usuario', requires_auth: false },
  { id: IDS.permisoTipoUsuarioEliminar, codigo: 'TIPO_USUARIO_ELIMINAR', modulo: 'TiposUsuario', accion: 'ELIMINAR', descripcion: 'Permite eliminar (soft-delete) tipos de usuario', requires_auth: false },
  // ─── Permisos de Catálogos Maestros ───
  { id: IDS.permisoCatalogoCrear, codigo: 'CATALOGO_CREAR', modulo: 'Catalogos', accion: 'CREAR', descripcion: 'Permite crear catálogos maestros y sus opciones', requires_auth: false },
  { id: IDS.permisoCatalogoEditar, codigo: 'CATALOGO_EDITAR', modulo: 'Catalogos', accion: 'EDITAR', descripcion: 'Permite actualizar catálogos maestros y sus opciones', requires_auth: false },
  { id: IDS.permisoCatalogoEliminar, codigo: 'CATALOGO_ELIMINAR', modulo: 'Catalogos', accion: 'ELIMINAR', descripcion: 'Permite eliminar (soft-delete) catálogos maestros y sus opciones', requires_auth: false },
  // ─── Permisos de Configuración General ───
  { id: IDS.permisoConfigGeneralLeer, codigo: 'CONFIG_GENERAL_LEER', modulo: 'ConfigGeneral', accion: 'LEER', descripcion: 'Permite consultar la configuración general institucional', requires_auth: false },
  { id: IDS.permisoConfigGeneralEditar, codigo: 'CONFIG_GENERAL_EDITAR', modulo: 'ConfigGeneral', accion: 'EDITAR', descripcion: 'Permite actualizar la configuración general institucional (con justificación y auth_code si se modifican fechas contables)', requires_auth: false },
  { id: IDS.permisoBitacoraConfigGeneralLeer, codigo: 'BITACORA_CONFIG_LEER', modulo: 'ConfigGeneral', accion: 'LEER', descripcion: 'Permite consultar la bitácora inmutable de configuración general', requires_auth: false },
  // ─── Permisos de Estructura Organizacional ───
  { id: IDS.permisoEstructuraLeer, codigo: 'ESTRUCTURA_LEER', modulo: 'EstructuraOrganizacional', accion: 'LEER', descripcion: 'Permite consultar los puestos organizacionales y el organigrama', requires_auth: false },
  { id: IDS.permisoEstructuraCrear, codigo: 'ESTRUCTURA_CREAR', modulo: 'EstructuraOrganizacional', accion: 'CREAR', descripcion: 'Permite crear puestos organizacionales', requires_auth: true },
  { id: IDS.permisoEstructuraEditar, codigo: 'ESTRUCTURA_EDITAR', modulo: 'EstructuraOrganizacional', accion: 'EDITAR', descripcion: 'Permite actualizar puestos organizacionales y sus opciones', requires_auth: true },
  { id: IDS.permisoEstructuraEliminar, codigo: 'ESTRUCTURA_ELIMINAR', modulo: 'EstructuraOrganizacional', accion: 'ELIMINAR', descripcion: 'Permite eliminar (soft-delete) puestos organizacionales', requires_auth: true },
  // ─── Permisos de catálogos (lectura) ───
  { id: IDS.permisoCatalogoLeer, codigo: 'CATALOGO_LEER', modulo: 'Catalogos', accion: 'LEER', descripcion: 'Permite consultar catálogos maestros y sus opciones', requires_auth: false },
  // ─── Permisos de parametrización UI (frontend dinámico) ───
  { id: IDS.permisoUiConfigLeer, codigo: 'UI_CONFIG_LEER', modulo: 'UiConfig', accion: 'LEER', descripcion: 'Permite consultar la configuración de frontend dinámico', requires_auth: false },
  { id: IDS.permisoUiConfigCrear, codigo: 'UI_CONFIG_CREAR', modulo: 'UiConfig', accion: 'CREAR', descripcion: 'Permite crear pantallas, acciones, botones, filtros, cuerpos y columnas de UI', requires_auth: true },
  { id: IDS.permisoUiConfigEditar, codigo: 'UI_CONFIG_EDITAR', modulo: 'UiConfig', accion: 'EDITAR', descripcion: 'Permite actualizar la configuración de frontend dinámico', requires_auth: true },
  { id: IDS.permisoUiConfigEliminar, codigo: 'UI_CONFIG_ELIMINAR', modulo: 'UiConfig', accion: 'ELIMINAR', descripcion: 'Permite eliminar (soft-delete) la configuración de frontend dinámico', requires_auth: true },
];

// ─── Catálogos maestros ─────────────────────────────────────────────────────
type CatalogoSeed = {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  funcionalidadCodigo: string;
  catalogoPadreCodigo?: string;
  activo: boolean;
};

const CATALOGOS: CatalogoSeed[] = [
  {
    id: IDS.catalogoCasaCentral,
    codigo: 'CASA_CENTRAL',
    nombre: 'Casa Central',
    descripcion: 'Sucursales y agencias habilitadas para operar como casa central',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    activo: true,
  },
  {
    id: IDS.catalogoPais,
    codigo: 'PAIS',
    nombre: 'Países del Sistema',
    descripcion: 'Países disponibles para la operación',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    activo: true,
  },
  {
    id: IDS.catalogoMoneda,
    codigo: 'MONEDA',
    nombre: 'Monedas del Sistema',
    descripcion: 'Monedas utilizadas en el sistema, con su nomenclatura y símbolo',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    activo: true,
  },
  {
    id: IDS.catalogoDepartamento,
    codigo: 'DEPARTAMENTO',
    nombre: 'Departamentos',
    descripcion: 'Departamentos del país, dependientes del catálogo PAIS',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    catalogoPadreCodigo: 'PAIS',
    activo: true,
  },
  {
    id: IDS.catalogoMunicipio,
    codigo: 'MUNICIPIO',
    nombre: 'Municipios',
    descripcion: 'Municipios del país, dependientes del catálogo DEPARTAMENTO',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    catalogoPadreCodigo: 'DEPARTAMENTO',
    activo: true,
  },
  {
    id: IDS.catalogoTipoDocumento,
    codigo: 'TIPO_DOCUMENTO',
    nombre: 'Tipos de Documento',
    descripcion: 'Documentos de identificación admitidos por el sistema',
    funcionalidadCodigo: 'FUNC_CONFIG_GENERAL',
    activo: true,
  },
  {
    id: IDS.catalogoAreaUnidad,
    codigo: 'AREA_UNIDAD',
    nombre: 'Áreas y Unidades',
    descripcion: 'Áreas y unidades organizacionales de la institución',
    funcionalidadCodigo: 'FUNC_ESTRUCTURA_ORGANIZACIONAL',
    activo: true,
  },
  {
    id: IDS.catalogoNivelJerarquico,
    codigo: 'NIVEL_JERARQUICO',
    nombre: 'Niveles Jerárquicos',
    descripcion: 'Niveles de la estructura jerárquica del organigrama, ordenados de mayor a menor',
    funcionalidadCodigo: 'FUNC_ESTRUCTURA_ORGANIZACIONAL',
    activo: true,
  },
  {
    id: IDS.catalogoTipoLinea,
    codigo: 'TIPO_LINEA',
    nombre: 'Tipos de Línea',
    descripcion: 'Tipos de línea del organigrama: sólida jerárquica y punteada de asesoría o comité',
    funcionalidadCodigo: 'FUNC_ESTRUCTURA_ORGANIZACIONAL',
    activo: true,
  },
];

// ─── Catálogos maestros (opciones) ──────────────────────────────────────────
type CatalogoOpcionSeed = {
  id: string;
  catalogoCodigo: string;
  codigo: string;
  nombre: string;
  orden: number;
  porDefecto?: boolean;
};

const CATALOGO_OPCIONES: CatalogoOpcionSeed[] = [
  // Casa Central
  { id: IDS.opcionCasaCentral001, catalogoCodigo: 'CASA_CENTRAL', codigo: 'AGE-001', nombre: 'Casa Central Zona Pradera', orden: 1, porDefecto: true },
  { id: IDS.opcionCasaCentral002, catalogoCodigo: 'CASA_CENTRAL', codigo: 'AGE-002', nombre: 'Sucursal Financiera Reforma', orden: 2 },
  { id: IDS.opcionCasaCentral003, catalogoCodigo: 'CASA_CENTRAL', codigo: 'AGE-003', nombre: 'Agencia Las Majadas', orden: 3 },
  { id: IDS.opcionCasaCentral004, catalogoCodigo: 'CASA_CENTRAL', codigo: 'AGE-004', nombre: 'Centro Financiero Los Próceres', orden: 4 },
  { id: IDS.opcionCasaCentral005, catalogoCodigo: 'CASA_CENTRAL', codigo: 'AGE-005', nombre: 'Agencia Quetzaltenango', orden: 5 },
  // País
  { id: IDS.opcionPaisGT, catalogoCodigo: 'PAIS', codigo: 'GT', nombre: 'Guatemala', orden: 1, porDefecto: true },
  { id: IDS.opcionPaisSV, catalogoCodigo: 'PAIS', codigo: 'SV', nombre: 'El Salvador', orden: 2 },
  { id: IDS.opcionPaisHN, catalogoCodigo: 'PAIS', codigo: 'HN', nombre: 'Honduras', orden: 3 },
  { id: IDS.opcionPaisCR, catalogoCodigo: 'PAIS', codigo: 'CR', nombre: 'Costa Rica', orden: 4 },
  { id: IDS.opcionPaisPA, catalogoCodigo: 'PAIS', codigo: 'PA', nombre: 'Panamá', orden: 5 },
  { id: IDS.opcionPaisUS, catalogoCodigo: 'PAIS', codigo: 'US', nombre: 'Estados Unidos', orden: 6 },
  // Moneda
  { id: IDS.opcionMonedaGTQ, catalogoCodigo: 'MONEDA', codigo: 'GTQ', nombre: 'Quetzales - GTQ', orden: 1, porDefecto: true },
  { id: IDS.opcionMonedaUSD, catalogoCodigo: 'MONEDA', codigo: 'USD', nombre: 'Dólares Estadounidenses - USD', orden: 2 },
  { id: IDS.opcionMonedaEUR, catalogoCodigo: 'MONEDA', codigo: 'EUR', nombre: 'Euros - EUR', orden: 3 },
  // Tipo de documento
  { id: IDS.opcionTipoDocumentoDPI, catalogoCodigo: 'TIPO_DOCUMENTO', codigo: 'DPI', nombre: 'Documento Personal de Identificación', orden: 1, porDefecto: true },
  { id: IDS.opcionTipoDocumentoPasaporte, catalogoCodigo: 'TIPO_DOCUMENTO', codigo: 'PASAPORTE', nombre: 'Pasaporte', orden: 2 },
  { id: IDS.opcionTipoDocumentoNit, catalogoCodigo: 'TIPO_DOCUMENTO', codigo: 'NIT', nombre: 'Número de Identificación Tributaria', orden: 3 },
  // Estructura organizacional — Área / Unidad
  { id: '22D75196-679D-45CE-A181-CD057084A824', catalogoCodigo: 'AREA_UNIDAD', codigo: 'GOB', nombre: 'Gerencia General', orden: 1, porDefecto: true },
  { id: '517463B5-4AF1-4496-BD7B-4BE4A944C69F', catalogoCodigo: 'AREA_UNIDAD', codigo: 'COM', nombre: 'Comercial', orden: 2 },
  { id: '2910BEC9-F1B9-467B-ACCE-57B24A3CE2B8', catalogoCodigo: 'AREA_UNIDAD', codigo: 'MER', nombre: 'Mercadeo', orden: 3 },
  { id: '79323287-FC9B-4800-8870-E30E2A188C21', catalogoCodigo: 'AREA_UNIDAD', codigo: 'LEG', nombre: 'Legal', orden: 4 },
  { id: '8549F49D-857D-4324-810D-1F4C070BCF3C', catalogoCodigo: 'AREA_UNIDAD', codigo: 'CON', nombre: 'Contabilidad', orden: 5 },
  { id: '5C7468EE-73F4-4C60-B1B6-0DB39323743E', catalogoCodigo: 'AREA_UNIDAD', codigo: 'OPE', nombre: 'Operaciones', orden: 6 },
  { id: 'BF7B8244-27E7-4859-BE39-8E25FF3789EF', catalogoCodigo: 'AREA_UNIDAD', codigo: 'TES', nombre: 'Tesorería', orden: 7 },
  { id: '2F415688-90EA-46EC-9A85-50055E9B3122', catalogoCodigo: 'AREA_UNIDAD', codigo: 'CUM', nombre: 'Cumplimiento', orden: 8 },
  { id: '9D2F8306-F04E-4BF1-B20C-B5BEFE5BABDB', catalogoCodigo: 'AREA_UNIDAD', codigo: 'RIE', nombre: 'Riesgos', orden: 9 },
  { id: '4439EE25-7BCF-47E8-82F6-A22D2BDB28D7', catalogoCodigo: 'AREA_UNIDAD', codigo: 'PRO', nombre: 'Proyectos', orden: 10 },
  // Estructura organizacional — Nivel jerárquico (orden ascendente desde la raíz)
  { id: '494DE39F-57C0-47B5-AAAF-DDAAB9AF9134', catalogoCodigo: 'NIVEL_JERARQUICO', codigo: 'DIRECTIVO', nombre: 'Directivo', orden: 1, porDefecto: true },
  { id: 'CEC96385-3F0A-4A78-96C6-58C1FC36CF25', catalogoCodigo: 'NIVEL_JERARQUICO', codigo: 'GERENCIAL', nombre: 'Gerencial', orden: 2 },
  { id: '50ECC6D3-3B01-4021-B465-EE3BCE2323DF', catalogoCodigo: 'NIVEL_JERARQUICO', codigo: 'JEFATURA', nombre: 'Jefatura', orden: 3 },
  { id: '843C2F17-6C36-47DF-8E7E-564653F4F164', catalogoCodigo: 'NIVEL_JERARQUICO', codigo: 'OPERATIVO', nombre: 'Operativo', orden: 4 },
  // Estructura organizacional — Tipo de línea
  { id: 'A438A2AE-90F8-4FBF-8A5B-D249EB3FA07A', catalogoCodigo: 'TIPO_LINEA', codigo: 'SOLIDA', nombre: 'Sólida jerárquica', orden: 1, porDefecto: true },
  { id: 'EEA707BD-C7EE-43CF-ACC0-B03E3D13F119', catalogoCodigo: 'TIPO_LINEA', codigo: 'PUNTEADA', nombre: 'Punteada de asesoría / comité', orden: 2 },
];

// ─── Estructura organizacional (puestos) ───────────────────────────────────
/**
 * Catálogo inicial abstraído del prototipo `docs/index.html`.
 *
 * Ajustes necesarios para cumplir las reglas del backend (decisión D2):
 * - Los 3 niveles del prototipo se resuelven por la profundidad real del
 *   árbol: 0 → DIRECTIVO, 1 → GERENCIAL, 2 → JEFATURA, 3 → OPERATIVO. El
 *   backend exige que el superior sea del nivel inmediatamente anterior.
 * - `PST-CUM-02` (Oficial de Cumplimiento Suplente) reporta a la raíz y no al
 *   titular: el suplente no puede ser subordinado del puesto titular.
 * - El área "Procesos" del prototipo se mapea a la opción PRO (Proyectos).
 * - Superior y suplente se declaran por `codigo` para no acoplar el seed a los
 *   UUID de los catálogos.
 */
type PuestoOrganizacionalSeed = {
  id: string;
  codigo: string;
  nombre: string;
  areaCodigo: string;
  nivelCodigo: string;
  tipoLineaCodigo: string;
  superiorCodigo: string | null;
  suplenteCodigo?: string | null;
  activo?: boolean;
};

/** UUID v4 deterministas para que el seed sea repetible. */
const puestoOrganizacionalId = (n: number) =>
  `E5C7A100-0000-4000-8000-${String(n).padStart(12, '0')}`;

const PUESTOS_ORGANIZACIONALES: PuestoOrganizacionalSeed[] = [
  // Nivel 1 — Gobierno corporativo
  { id: puestoOrganizacionalId(1), codigo: 'PST-GOB-01', nombre: 'Consejo de Administración', areaCodigo: 'GOB', nivelCodigo: 'DIRECTIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: null },

  // Nivel 2 — Jefaturas, titulares y control (hijos directos de la raíz)
  { id: puestoOrganizacionalId(2), codigo: 'PST-COM-01', nombre: 'Comité de Inversión', areaCodigo: 'GOB', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'PUNTEADA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(3), codigo: 'PST-MER-01', nombre: 'Mercadeo', areaCodigo: 'GOB', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'PUNTEADA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(4), codigo: 'PST-LEG-01', nombre: 'Legal', areaCodigo: 'GOB', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'PUNTEADA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(5), codigo: 'PST-CON-01', nombre: 'Contador General (Contabilidad)', areaCodigo: 'CON', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(6), codigo: 'PST-OPE-01', nombre: 'Jefe de Operaciones (Operaciones)', areaCodigo: 'OPE', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(7), codigo: 'PST-TES-01', nombre: 'Tesorería (Estructurador)', areaCodigo: 'TES', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(8), codigo: 'PST-CUM-01', nombre: 'Oficial de Cumplimiento Titular', areaCodigo: 'CUM', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01', suplenteCodigo: 'PST-CUM-02' },
  { id: puestoOrganizacionalId(9), codigo: 'PST-RIE-01', nombre: 'Coordinador de Riesgos', areaCodigo: 'RIE', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(10), codigo: 'PST-PRO-01', nombre: 'Coordinador de Procesos', areaCodigo: 'PRO', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },
  { id: puestoOrganizacionalId(11), codigo: 'PST-CUM-02', nombre: 'Oficial de Cumplimiento Suplente', areaCodigo: 'CUM', nivelCodigo: 'GERENCIAL', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-GOB-01' },

  // Nivel 3 — Jefaturas de línea y control
  { id: puestoOrganizacionalId(12), codigo: 'PST-CON-02', nombre: 'Auxiliar Contable I', areaCodigo: 'CON', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-CON-01' },
  { id: puestoOrganizacionalId(13), codigo: 'PST-CON-03', nombre: 'Auxiliar Contable II', areaCodigo: 'CON', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-CON-01' },
  { id: puestoOrganizacionalId(14), codigo: 'PST-CTR-01', nombre: 'Control Interno', areaCodigo: 'OPE', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-OPE-01' },
  { id: puestoOrganizacionalId(15), codigo: 'PST-TDG-01', nombre: 'Coordinador Transformación Digital', areaCodigo: 'OPE', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-OPE-01' },
  { id: puestoOrganizacionalId(16), codigo: 'PST-BOF-01', nombre: 'Coordinador Back Office', areaCodigo: 'OPE', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-OPE-01' },
  { id: puestoOrganizacionalId(17), codigo: 'PST-SAC-01', nombre: 'Coordinadora Servicio al Cliente', areaCodigo: 'OPE', nivelCodigo: 'JEFATURA', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-OPE-01' },

  // Nivel 4 — Operación y especialistas
  { id: puestoOrganizacionalId(18), codigo: 'PST-SOP-01', nombre: 'Soporte I', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-TDG-01' },
  { id: puestoOrganizacionalId(19), codigo: 'PST-SOP-02', nombre: 'Soporte II', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-TDG-01' },
  { id: puestoOrganizacionalId(20), codigo: 'PST-AOP-01', nombre: 'Analista de Operaciones I', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-BOF-01' },
  { id: puestoOrganizacionalId(21), codigo: 'PST-AOP-02', nombre: 'Analista de Operaciones II', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-BOF-01' },
  { id: puestoOrganizacionalId(22), codigo: 'PST-ASC-01', nombre: 'Asistente de Servicio al Cliente I', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-SAC-01' },
  { id: puestoOrganizacionalId(23), codigo: 'PST-ASC-02', nombre: 'Asistente de Servicio al Cliente II', areaCodigo: 'OPE', nivelCodigo: 'OPERATIVO', tipoLineaCodigo: 'SOLIDA', superiorCodigo: 'PST-SAC-01' },
];

// ─── Configuración General (singleton) ──────────────────────────────────────
// Fechas fijas para que el seed sea reproducible: apertura 24/11/2026, último
// cierre diario 23/11/2026 y último cierre mensual 31/10/2026.
const CONFIG_GENERAL = {
  codigoInterno: 'HVC-CORP-001',
  nombreComercial: 'HVC Kapital Sociedad Anónima',
  codigoCasaCentral: IDS.opcionCasaCentral001,
  pais: IDS.opcionPaisGT,
  monedaPrincipal: IDS.opcionMonedaGTQ,
  fechaCierre: '2026-11-23',
  fechaApertura: '2026-11-24',
  cierreMensual: '2026-10-31',
  nit: '7845129-3',
  codigoSIB: 'SIB-PENDIENTE',
  registroMercadoValores: 'RMV-PENDIENTE',
  representanteLegal: 'Representante Legal Pendiente',
  dpiRepresentante: '0000000000000',
  direccionFiscal: 'Ciudad de Guatemala, Guatemala',
  horaInicioOp: '08:30',
  horaCierreOp: '17:00',
  activo: true,
};

// ─── Jerarquía Módulo → Funcionalidad ──────────────────────────────────────
interface ConfigModuloSeed {
  codigo: string;
  nombre: string;
  descripcion: string;
  orden: number;
}

interface FuncionalidadSeed {
  moduloCodigo: string;
  codigo: string;
  nombre: string;
  descripcion: string;
  orden: number;
}

const CONFIG_MODULOS: ConfigModuloSeed[] = [
  { codigo: 'MOD_CREDITOS', nombre: 'Créditos', descripcion: 'Originación, tasas, comisiones y límites de financiamiento.', orden: 1 },
  { codigo: 'MOD_COBRANZA', nombre: 'Cobranza', descripcion: 'Gestión de mora, castigos y recuperación.', orden: 2 },
  { codigo: 'MOD_SEGURIDAD', nombre: 'Seguridad', descripcion: 'Control de acceso, sesiones y tokens.', orden: 3 },
  { codigo: 'MOD_FACTURACION', nombre: 'Facturación', descripcion: 'Timbrado CFDI, impuestos y retenciones.', orden: 4 },
  { codigo: 'MOD_NOTIFICACIONES', nombre: 'Notificaciones', descripcion: 'Alertas por SMS y correo electrónico.', orden: 5 },
  { codigo: 'MOD_SISTEMA', nombre: 'Sistema', descripcion: 'Parámetros generales y catálogos transversales del sistema.', orden: 6 },
  { codigo: 'MOD_EMISOR', nombre: 'Emisor', descripcion: 'Productos, impuestos y datos del emisor.', orden: 7 },
  { codigo: 'MOD_INVERSIONISTAS', nombre: 'Inversionistas', descripcion: 'Datos generales y perfilamiento de inversionistas.', orden: 8 },
  { codigo: 'MOD_OPERACIONES', nombre: 'Operaciones', descripcion: 'Operaciones y movimientos del negocio.', orden: 9 },
];

const FUNCIONALIDADES: FuncionalidadSeed[] = [
  { moduloCodigo: 'MOD_SISTEMA', codigo: 'FUNC_CONFIG_GENERAL', nombre: 'Configuración General', descripcion: 'Catálogos maestros de la configuración institucional.', orden: 1 },
  { moduloCodigo: 'MOD_SISTEMA', codigo: 'FUNC_DATOS_GENERALES', nombre: 'Datos Generales', descripcion: 'Catálogos transversales de datos generales.', orden: 2 },
  { moduloCodigo: 'MOD_EMISOR', codigo: 'FUNC_PRODUCTOS', nombre: 'Productos', descripcion: 'Catálogos de productos financieros.', orden: 1 },
  { moduloCodigo: 'MOD_EMISOR', codigo: 'FUNC_IMPUESTOS', nombre: 'Impuestos', descripcion: 'Catálogos de impuestos y retenciones.', orden: 2 },
  { moduloCodigo: 'MOD_INVERSIONISTAS', codigo: 'FUNC_PERFILAMIENTO_KYC', nombre: 'Perfilamiento KYC', descripcion: 'Catálogos de perfilamiento y conocimiento del cliente.', orden: 1 },
  { moduloCodigo: 'MOD_OPERACIONES', codigo: 'FUNC_OPERACIONES', nombre: 'Operaciones', descripcion: 'Catálogos de operaciones y movimientos.', orden: 1 },
  // Funcionalidades de configuración que antes eran políticas.
  { moduloCodigo: 'MOD_CREDITOS', codigo: 'POL_TASAS_COMISIONES', nombre: 'Tasas y Comisiones', descripcion: 'Tasas de interés, comisiones y cargos aplicables.', orden: 3 },
  { moduloCodigo: 'MOD_CREDITOS', codigo: 'POL_ORIGINACION_LIMITES', nombre: 'Originación y Límites', descripcion: 'Montos máximos, plazos y reglas de originación.', orden: 4 },
  { moduloCodigo: 'MOD_COBRANZA', codigo: 'POL_MORA_CASTIGOS', nombre: 'Mora y Castigos', descripcion: 'Días de gracia, penalizaciones y castigo de cartera.', orden: 1 },
  { moduloCodigo: 'MOD_SEGURIDAD', codigo: 'POL_CONTROL_ACCESO', nombre: 'Control de Acceso', descripcion: 'Intentos fallidos, bloqueo y políticas de acceso.', orden: 1 },
  { moduloCodigo: 'MOD_SEGURIDAD', codigo: 'POL_SESIONES_TOKENS', nombre: 'Sesiones y Tokens', descripcion: 'Expiración de sesiones y vigencia de tokens.', orden: 2 },
  { moduloCodigo: 'MOD_FACTURACION', codigo: 'POL_TIMBRADO_CFDI', nombre: 'Timbrado CFDI', descripcion: 'Proveedor de timbrado y datos fiscales.', orden: 1 },
  { moduloCodigo: 'MOD_FACTURACION', codigo: 'POL_IMPUESTOS_RETENCIONES', nombre: 'Impuestos y Retenciones', descripcion: 'Tasas de IVA, ISR y retenciones.', orden: 2 },
  { moduloCodigo: 'MOD_NOTIFICACIONES', codigo: 'POL_ALERTAS_SMS_EMAIL', nombre: 'Alertas SMS y Email', descripcion: 'Remitentes y plantillas de notificación.', orden: 1 },
  { moduloCodigo: 'MOD_SISTEMA', codigo: 'POL_REGLAS_GENERALES', nombre: 'Reglas Generales', descripcion: 'Parámetros generales del sistema.', orden: 3 },
  { moduloCodigo: 'MOD_SISTEMA', codigo: 'FUNC_ESTRUCTURA_ORGANIZACIONAL', nombre: 'Estructura Organizacional', descripcion: 'Catálogos y puestos de la estructura organizacional y el organigrama.', orden: 4 },
];

// ─── DataSource bootstrap ────────────────────────────────────────────────────
async function bootstrap(): Promise<DataSource> {
  const ds = new DataSource({
    type: (process.env.DB_TYPE as 'mssql') || 'mssql',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 1433,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    // `allEntities` es la fuente única: evita que el seed quede desfasado al
    // agregar entidades nuevas.
    entities: allEntities,
    synchronize: false,
    options: {
      useUTC: true,
      trustServerCertificate: true,
    },
  });

  return ds.initialize();
}

// ─── Helper: safe insert ─────────────────────────────────────────────────────
async function exists<T>(repo: any, where: Record<string, any>): Promise<boolean> {
  const count = await repo.count({ where });
  return count > 0;
}

// ─── Seed functions ──────────────────────────────────────────────────────────

async function seedRoles(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Rol);

  const roles = [
    { id: IDS.rolAdmin, nombre: 'Administrador', invitado: false, esAdmin: true },
    { id: IDS.rolOperador, nombre: 'Operador', invitado: false, esAdmin: false },
    { id: IDS.rolInvitado, nombre: 'Invitado', invitado: true, esAdmin: false },    
    { id: IDS.rolAdmin, nombre: 'Administrador', invitado: false, esAdmin: false },
  ];

  for (const rol of roles) {
    if (!(await exists(repo, { id: rol.id }))) {
      await repo.save(repo.create(rol));
      console.log(`  ✅ Rol "${rol.nombre}" creado.`);
    } else {
      console.log(`  ⏭️  Rol "${rol.nombre}" ya existe — omitido.`);
    }
  }
}

async function seedSucursales(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Sucursal);

  const sucursales = [
    { id: IDS.sucursalGeneral, nombre: 'GENERAL', municipio: 'Guatemala', departamento: 'Guatemala', central: true },
    { id: IDS.sucursalCentral, nombre: 'Sucursal Central', municipio: 'GUATEMALA', departamento: 'GUATEMALA', telefono: '2345-6789', direccion: '5a Avenida 10-20, Zona 1', central: false },
  ];

  for (const suc of sucursales) {
    if (!(await exists(repo, { id: suc.id }))) {
      await repo.save(repo.create(suc));
      console.log(`  ✅ Sucursal "${suc.nombre}" creada.`);
    } else {
      console.log(`  ⏭️  Sucursal "${suc.nombre}" ya existe — omitida.`);
    }
  }
}

async function seedPuestos(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Puesto);

  const puestos = [
    { id: IDS.puestoAdmin, nombre: 'Administrador', activo: true },
    { id: IDS.puestoAdminGeneral, nombre: 'Administrador General', activo: true },
  ];

  for (const puesto of puestos) {
    if (!(await exists(repo, { id: puesto.id }))) {
      await repo.save(repo.create(puesto));
      console.log(`  ✅ Puesto "${puesto.nombre}" creado.`);
    } else {
      console.log(`  ⏭️  Puesto "${puesto.nombre}" ya existe — omitido.`);
    }
  }
}

async function seedTiposUsuario(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(TipoUsuario);

  const tipos = [
    { id: IDS.tipoUsuarioInversor, codigo: 'INVERSOR', nombre: 'Inversor', descripcion: 'Clientes que invierten en productos de HVC Kapital', activo: true },
    { id: IDS.tipoUsuarioEmpleado, codigo: 'EMPLEADO', nombre: 'Empleado', descripcion: 'Colaboradores de HVC Kapital', activo: true },
  ];

  for (const tipo of tipos) {
    if (!(await exists(repo, { codigo: tipo.codigo }))) {
      await repo.save(repo.create(tipo));
      console.log(`  ✅ Tipo de usuario "${tipo.codigo}" creado.`);
    } else {
      console.log(`  ⏭️  Tipo de usuario "${tipo.codigo}" ya existe — omitido.`);
    }
  }
}

async function seedAdminUsers(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Usuario);

  // Passwords from environment — NEVER hardcoded (SAST-compliant)
  const rawPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!rawPassword) {
    console.warn(
      '  ⚠️  SEED_ADMIN_PASSWORD no está definido. Se crea el usuario admin sin clave válida.',
    );
  }

  const rawPassword1 = process.env.SEED_ADMIN1_PASSWORD;
  if (!rawPassword1) {
    console.warn(
      '  ⚠️  SEED_ADMIN1_PASSWORD no está definido. Se crea el usuario admin1 sin clave válida.',
    );
  }

  const hashedPassword = rawPassword
    ? await bcrypt.hash(rawPassword, 10)
    : 'PENDING_HASH';

  const hashedPassword1 = rawPassword1
    ? await bcrypt.hash(rawPassword1, 10)
    : 'PENDING_HASH';

  const rawAuthCode = process.env.SEED_ADMIN_AUTH_CODE;
  if (!rawAuthCode) {
    console.warn(
      '  ⚠️  SEED_ADMIN_AUTH_CODE no está definido. El usuario admin se crea sin PIN de autorización.',
    );
  }

  const rawAuthCode1 = process.env.SEED_ADMIN1_AUTH_CODE;
  if (!rawAuthCode1) {
    console.warn(
      '  ⚠️  SEED_ADMIN1_AUTH_CODE no está definido. El usuario admin1 se crea sin PIN de autorización.',
    );
  }

  if ((rawAuthCode || rawAuthCode1) && !process.env.AUTH_CODE_SECRET) {
    throw new Error(
      'AUTH_CODE_SECRET es obligatorio para hashear los auth_code del seed (HMAC-SHA256).',
    );
  }

  const hashedAuthCode = rawAuthCode ? hashAuthCode(rawAuthCode) : undefined;
  const hashedAuthCode1 = rawAuthCode1 ? hashAuthCode(rawAuthCode1) : undefined;

  const users = [
    {
      id: IDS.userAdmin,
      nombreCompleto: 'Administrador del sistema',
      nombre1: 'Administrador',
      apellido1: 'General',
      apellido2: 'Sistema',
      userName: process.env.SEED_ADMIN_USERNAME || 'sysadmin',
      correo: process.env.SEED_ADMIN_EMAIL || 'admindtd@gmail.com',
      clave: hashedPassword,
      activo: true,
      autoriza: true,
      auth_code: hashedAuthCode,
      rolId: IDS.rolAdmin,
      puestoId: IDS.puestoAdmin,
      sucursalId: IDS.sucursalGeneral,
    },
    {
      id: IDS.userAdmin1,
      nombreCompleto: 'Administrador 1',
      nombre1: 'Admin',
      apellido1: 'Auxiliar',
      apellido2: 'Sistema',
      userName: process.env.SEED_ADMIN1_USERNAME || 'admin1',
      correo: process.env.SEED_ADMIN1_EMAIL || 'admin.auxiliar@hvc.com',
      clave: hashedPassword1,
      fotoUrl: 'storage/perfil/admin1-1787326762011.jpg',
      activo: true,
      autoriza: true,
      auth_code: hashedAuthCode1,
      rolId: IDS.rolAdmin,
      puestoId: IDS.puestoAdmin,
      sucursalId: IDS.sucursalGeneral,
    },
  ];

  for (const user of users) {
    if (!(await exists(repo, { id: user.id }))) {
      await repo.save(repo.create(user));
      console.log(`  ✅ Usuario "${user.userName}" creado.`);
    } else {
      console.log(`  ⏭️  Usuario "${user.userName}" ya existe — omitido.`);
    }
  }
}

async function seedMenus(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Menu);

  for (const menu of MENUS) {
    if (!(await exists(repo, { id: menu.id }))) {
      await repo.save(repo.create(menu));
      console.log(`  ✅ Menú "${menu.label}" creado.`);
    } else {
      console.log(`  ⏭️  Menú "${menu.label}" ya existe — omitido.`);
    }
  }
}

async function seedAccesos(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Acceso);

  for (const acceso of ACCESOS_ADMIN) {
    const yaAsignado =
      (await exists(repo, { id: acceso.id })) ||
      (await exists(repo, { rolId: IDS.rolAdmin, menuId: acceso.menuId }));

    if (!yaAsignado) {
      await repo.save(
        repo.create({
          id: acceso.id,
          ordenMenu: acceso.ordenMenu,
          showApp: true,
          showWeb: true,
          activo: true,
          menuId: acceso.menuId,
          rolId: IDS.rolAdmin,
          mainMenuId: acceso.mainMenuId ?? undefined,
        }),
      );
      console.log(`  ✅ Acceso al menú ${acceso.menuId} para admin creado.`);
    } else {
      console.log(`  ⏭️  Acceso al menú ${acceso.menuId} para admin ya existe — omitido.`);
    }
  }
}

async function seedPermisos(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Permiso);

  for (const permiso of PERMISOS) {
    if (!(await exists(repo, { id: permiso.id }))) {
      await repo.save(repo.create(permiso));
      console.log(`  ✅ Permiso "${permiso.codigo}" creado.`);
    } else {
      console.log(`  ⏭️  Permiso "${permiso.codigo}" ya existe — omitido.`);
    }
  }
}

async function seedPermisosRol(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(PermisoRol);
  const permisoRepo = ds.getRepository(Permiso);

  const allPermisos = await permisoRepo.find();

  for (const p of allPermisos) {
    const alreadyAssigned = await repo.findOne({
      where: { rolId: IDS.rolAdmin, permisoId: p.id },
    });

    if (!alreadyAssigned) {
      await repo.save(
        repo.create({
          rolId: IDS.rolAdmin,
          permisoId: p.id,
          autoriza: true,
        }),
      );
      console.log(`  ✅ Permiso-Rol "${p.codigo}" → Admin asignado.`);
    } else {
      console.log(`  ⏭️  Permiso-Rol "${p.codigo}" → Admin ya existe — omitido.`);
    }
  }
}

async function seedConfigModulos(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Modulo);

  for (const modulo of CONFIG_MODULOS) {
    const existente = await repo.findOne({ where: { codigo: modulo.codigo } });
    if (existente) {
      // Idempotente por `codigo`: se refresca el nombre/orden sin regenerar id.
      await repo.update(
        { id: existente.id },
        { nombre: modulo.nombre, orden: modulo.orden },
      );
      console.log(`  ⏭️  Módulo "${modulo.codigo}" ya existe — actualizado.`);
    } else {
      await repo.save(repo.create(modulo));
      console.log(`  ✅ Módulo "${modulo.codigo}" creado.`);
    }
  }
}

async function seedFuncionalidades(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Funcionalidad);
  const moduloRepo = ds.getRepository(Modulo);

  for (const funcionalidad of FUNCIONALIDADES) {
    const modulo = await moduloRepo.findOne({
      where: { codigo: funcionalidad.moduloCodigo },
    });

    // La funcionalidad se referencia por UUID (`moduloId`); el código del
    // módulo solo es un atajo del seed.
    if (!modulo) {
      console.warn(
        `  ⚠️  Módulo "${funcionalidad.moduloCodigo}" no existe — funcionalidad "${funcionalidad.codigo}" omitida.`,
      );
      continue;
    }

    const existente = await repo.findOne({
      where: { codigo: funcionalidad.codigo },
    });
    if (existente) {
      await repo.update(
        { id: existente.id },
        {
          nombre: funcionalidad.nombre,
          orden: funcionalidad.orden,
          moduloId: modulo.id,
        },
      );
      console.log(
        `  ⏭️  Funcionalidad "${funcionalidad.codigo}" ya existe — actualizada.`,
      );
    } else {
      await repo.save(
        repo.create({
          moduloId: modulo.id,
          codigo: funcionalidad.codigo,
          nombre: funcionalidad.nombre,
          descripcion: funcionalidad.descripcion,
          orden: funcionalidad.orden,
        }),
      );
      console.log(`  ✅ Funcionalidad "${funcionalidad.codigo}" creada.`);
    }
  }
}

async function seedConfig(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Config);
  const funcionalidadRepo = ds.getRepository(Funcionalidad);

  const configs = [
    { id: IDS.configDiasClave, funcionalidadCodigo: 'POL_SESIONES_TOKENS', llave: 'DIAS_VENCIMIENTO_CLAVE', valor: '90', tipo: 'number', descripcion: 'Días que transcurren antes de exigir cambio de contraseña.', activo: true },
    { id: IDS.configMetodoAuthDefault, funcionalidadCodigo: 'POL_CONTROL_ACCESO', llave: 'METODO_AUTENTICACION_DEFAULT', valor: 'Local', tipo: 'string', descripcion: 'Método de autenticación por defecto para usuarios (Local o Active Directory)', activo: true },
    { id: IDS.configRolDefault, funcionalidadCodigo: 'POL_REGLAS_GENERALES', llave: 'ROL_DEFAULT_ID', valor: IDS.rolInvitado, tipo: 'string', descripcion: 'UUID del rol asignado por defecto al crear o editar un usuario si se selecciona la opción Por Defecto.', activo: true },
  ];

  for (const { funcionalidadCodigo, ...config } of configs) {
    const funcionalidad = await funcionalidadRepo.findOne({
      where: { codigo: funcionalidadCodigo },
    });
    if (!funcionalidad) {
      console.warn(
        `  ⚠️  Funcionalidad "${funcionalidadCodigo}" no existe — Config "${config.llave}" omitido.`,
      );
      continue;
    }

    if (!(await exists(repo, { id: config.id }))) {
      await repo.save(
        repo.create({ ...config, funcionalidadId: funcionalidad.id }),
      );
      console.log(`  ✅ Config "${config.llave}" creado.`);
    } else {
      console.log(`  ⏭️  Config "${config.llave}" ya existe — omitido.`);
    }
  }
}

async function seedKeys(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Keys);

  if (!(await exists(repo, { id: IDS.keysIntegracion }))) {
    // Key value from environment — NEVER hardcoded (SAST-compliant)
    const rawKey = process.env.SEED_ERP_KEY;
    if (!rawKey) {
      console.warn(
        '  ⚠️  SEED_ERP_KEY no está definido. Se omite la llave de integración ERP.',
      );
      return;
    }

    const keyValue = Buffer.from(rawKey, 'hex');

    await repo.save(
      repo.create({
        id: IDS.keysIntegracion,
        nombre: 'Integración ERP',
        descripcion: 'Llave usada por el ERP para sincronizar catálogos cada noche.',
        valor: keyValue,
        activo: true,
      }),
    );
    console.log('  ✅ Keys "Integración ERP" creado.');
  } else {
    console.log('  ⏭️  Keys "Integración ERP" ya existe — omitido.');
  }
}

async function seedCatalogos(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(Catalogo);
  const funcionalidadRepo = ds.getRepository(Funcionalidad);

  for (const catalogo of CATALOGOS) {
    const funcionalidad = await funcionalidadRepo.findOne({
      where: { codigo: catalogo.funcionalidadCodigo },
    });

    if (!funcionalidad) {
      console.warn(
        `  ⚠️  Funcionalidad "${catalogo.funcionalidadCodigo}" no existe — catálogo "${catalogo.codigo}" omitido.`,
      );
      continue;
    }

    // El catálogo padre se resuelve por código; se persiste su UUID.
    let catalogoPadreId: string | null = null;
    if (catalogo.catalogoPadreCodigo) {
      const padre = await repo.findOne({
        where: { codigo: catalogo.catalogoPadreCodigo },
      });
      if (!padre) {
        console.warn(
          `  ⚠️  Catálogo padre "${catalogo.catalogoPadreCodigo}" no existe — catálogo "${catalogo.codigo}" omitido.`,
        );
        continue;
      }
      catalogoPadreId = padre.id;
    }

    const existente = await repo.findOne({
      where: { codigo: catalogo.codigo },
    });
    if (existente) {
      // No se toca `catalogoPadreId`: el trigger bloquea cambiarlo cuando ya
      // existen opciones registradas.
      await repo.update(
        { id: existente.id },
        {
          nombre: catalogo.nombre,
          descripcion: catalogo.descripcion,
          funcionalidadId: funcionalidad.id,
        },
      );
      console.log(`  ⏭️  Catálogo "${catalogo.codigo}" ya existe — actualizado.`);
    } else {
      await repo.save(
        repo.create({
          id: catalogo.id,
          funcionalidadId: funcionalidad.id,
          catalogoPadreId,
          codigo: catalogo.codigo,
          nombre: catalogo.nombre,
          descripcion: catalogo.descripcion,
          activo: catalogo.activo,
        }),
      );
      console.log(`  ✅ Catálogo "${catalogo.codigo}" creado.`);
    }
  }
}

async function seedCatalogoOpciones(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(CatalogoOpciones);
  const catalogoRepo = ds.getRepository(Catalogo);

  for (const { catalogoCodigo, ...opcion } of CATALOGO_OPCIONES) {
    const catalogo = await catalogoRepo.findOne({
      where: { codigo: catalogoCodigo },
    });

    if (!catalogo) {
      console.warn(
        `  ⚠️  Catálogo "${catalogoCodigo}" no existe — opción "${opcion.codigo}" omitida.`,
      );
      continue;
    }

    if (!catalogo.activo) {
      console.warn(
        `  ⚠️  Catálogo "${catalogoCodigo}" está inactivo — opciones omitidas.`,
      );
      continue;
    }

    if (!(await exists(repo, { catalogoId: catalogo.id, codigo: opcion.codigo }))) {
      await repo.save(
        repo.create({
          ...opcion,
          catalogoId: catalogo.id,
          // El seed actual solo siembra catálogos raíz.
          opcionPadreId: null,
          porDefecto: opcion.porDefecto ?? false,
        }),
      );
      console.log(
        `  ✅ Opción "${opcion.codigo}" del catálogo "${catalogoCodigo}" creada.`,
      );
    } else {
      console.log(
        `  ⏭️  Opción "${opcion.codigo}" del catálogo "${catalogoCodigo}" ya existe — omitida.`,
      );
    }
  }
}

async function seedPuestosOrganizacionales(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(PuestoOrganizacional);
  const catalogoRepo = ds.getRepository(Catalogo);
  const opcionRepo = ds.getRepository(CatalogoOpciones);

  const opcionPorCodigo = async (
    catalogoCodigo: string,
    opcionCodigo: string,
  ): Promise<CatalogoOpciones | null> => {
    const catalogo = await catalogoRepo.findOne({
      where: { codigo: catalogoCodigo },
    });
    if (!catalogo) {
      console.warn(
        `  ⚠️  Catálogo "${catalogoCodigo}" no existe — puesto con opción "${opcionCodigo}" omitido.`,
      );
      return null;
    }

    const opcion = await opcionRepo.findOne({
      where: { catalogoId: catalogo.id, codigo: opcionCodigo },
    });
    if (!opcion) {
      console.warn(
        `  ⚠️  Opción "${opcionCodigo}" del catálogo "${catalogoCodigo}" no existe — puesto omitido.`,
      );
    }
    return opcion;
  };

  // Código → UUID real (sembrado ahora o ya existente en la base).
  const idPorCodigo = new Map<string, string>();
  const creados = new Set<string>();

  for (const seed of PUESTOS_ORGANIZACIONALES) {
    const area = await opcionPorCodigo('AREA_UNIDAD', seed.areaCodigo);
    const nivel = await opcionPorCodigo(
      'NIVEL_JERARQUICO',
      seed.nivelCodigo,
    );
    const tipoLinea = await opcionPorCodigo(
      'TIPO_LINEA',
      seed.tipoLineaCodigo,
    );

    if (!area || !nivel || !tipoLinea) continue;

    const existente = await repo.findOne({
      where: { codigo: seed.codigo },
      withDeleted: true,
    });

    if (existente) {
      idPorCodigo.set(seed.codigo, existente.id);
      console.log(
        `  ⏭️  Puesto "${seed.codigo} — ${seed.nombre}" ya existe — omitido.`,
      );
      continue;
    }

    let superiorId: string | null = null;
    if (seed.superiorCodigo) {
      superiorId = idPorCodigo.get(seed.superiorCodigo) ?? null;
      if (!superiorId) {
        console.warn(
          `  ⚠️  Puesto superior "${seed.superiorCodigo}" no resuelto — puesto "${seed.codigo}" omitido.`,
        );
        continue;
      }
    }

    await repo.save(
      repo.create({
        id: seed.id,
        codigo: seed.codigo,
        nombre: seed.nombre,
        areaId: area.id,
        nivelJerarquicoId: nivel.id,
        tipoLineaId: tipoLinea.id,
        puestoSuperiorId: superiorId,
        // La suplencia se asigna en una segunda pasada: es una FK
        // autorreferente y el suplente puede declararse después del titular.
        puestoSuplenteId: null,
        activo: seed.activo ?? true,
      }),
    );

    idPorCodigo.set(seed.codigo, seed.id);
    creados.add(seed.codigo);
    console.log(
      `  ✅ Puesto "${seed.codigo} — ${seed.nombre}" creado.`,
    );
  }

  for (const seed of PUESTOS_ORGANIZACIONALES) {
    if (!seed.suplenteCodigo || !creados.has(seed.codigo)) continue;

    const suplenteId = idPorCodigo.get(seed.suplenteCodigo);
    if (!suplenteId) {
      console.warn(
        `  ⚠️  Puesto suplente "${seed.suplenteCodigo}" no resuelto — suplencia de "${seed.codigo}" omitida.`,
      );
      continue;
    }

    await repo.update(
      { id: idPorCodigo.get(seed.codigo) },
      { puestoSuplenteId: suplenteId },
    );
    console.log(
      `  🔗 Suplencia "${seed.codigo}" → "${seed.suplenteCodigo}" asignada.`,
    );
  }
}

async function seedConfigGeneral(ds: DataSource): Promise<void> {
  const repo = ds.getRepository(ConfigGeneral);

  if ((await repo.count()) > 0) {
    console.log('  ⏭️  Configuración General ya existe — omitida.');
    return;
  }

  // Los tres UUID deben existir, estar activos y pertenecer al catálogo
  // esperado: sus FKs son NO ACTION.
  const opcionRepo = ds.getRepository(CatalogoOpciones);
  const referencias = [
    { campo: 'codigoCasaCentral', id: CONFIG_GENERAL.codigoCasaCentral, catalogo: 'CASA_CENTRAL' },
    { campo: 'pais', id: CONFIG_GENERAL.pais, catalogo: 'PAIS' },
    { campo: 'monedaPrincipal', id: CONFIG_GENERAL.monedaPrincipal, catalogo: 'MONEDA' },
  ];

  for (const referencia of referencias) {
    const opcion = await opcionRepo.findOne({
      where: { id: referencia.id, activo: true },
      relations: { catalogo: true },
    });
    if (!opcion || !opcion.catalogo || opcion.catalogo.codigo !== referencia.catalogo) {
      console.warn(
        `  ⚠️  La opción de catálogo para "${referencia.campo}" no existe, está inactiva o no pertenece al catálogo ${referencia.catalogo} — Configuración General omitida.`,
      );
      return;
    }
  }

  await ds.transaction(async (manager) => {
    const configRepo = manager.getRepository(ConfigGeneral);
    const bitacoraRepo = manager.getRepository(BitacoraConfigGeneral);

    const config = await configRepo.save(
      configRepo.create({ id: IDS.configGeneral, ...CONFIG_GENERAL }),
    );

    const snapshot = { id: config.id, ...CONFIG_GENERAL };

    await bitacoraRepo.save(
      bitacoraRepo.create({
        id: IDS.bitacoraConfigGeneralSeed,
        registroId: config.id,
        accion: 'INSERT',
        versionAnterior: null,
        versionNueva: JSON.stringify(snapshot),
        camposModificados: JSON.stringify(Object.keys(CONFIG_GENERAL)),
        justificacion: 'Registro institucional inicial creado por el seed.',
        estacionIp: null,
        usuarioId: null,
        bitacoraAutorizacionId: null,
        origen: 'MIGRACION_SEED',
      }),
    );
  });

  console.log('  ✅ Configuración General creada con su evento INSERT.');
}

// ─── Frontend dinámico (esquema ui) ─────────────────────────────────────────

/**
 * Íconos Lucide ya usados por la aplicación (menús actuales) más los íconos
 * operativos estándar del motor UI. La whitelist alimenta las validaciones de
 * `UiPantalla.iconoOverride` y `UiBoton.icono`.
 */
const UI_ICONOS = [
  // Menús existentes
  'settings', 'circle-user-round', 'user-check', 'menu', 'user-lock', 'users',
  'store', 'lock', 'clipboard-list', 'shield-check', 'images', 'database',
  // Acciones y navegación
  'plus', 'download', 'upload', 'square-pen', 'pencil', 'trash-2',
  'sliders-horizontal', 'search', 'shield', 'eye', 'refresh-cw', 'x', 'check',
  'filter', 'chevron-down', 'chevron-right', 'chevron-left', 'more-vertical',
  'file-text', 'calendar', 'building-2', 'table', 'list', 'save', 'arrow-left',
  'log-out', 'key-round', 'layout-dashboard',
];

async function crearSiNoExiste(
  repo: any,
  where: Record<string, any>,
  datos: Record<string, any>,
  etiqueta: string,
): Promise<{ registro: any; creado: boolean }> {
  const existente = await repo.findOne({ where });
  if (existente) {
    console.log(`  ⏭️  ${etiqueta} ya existe — omitido.`);
    return { registro: existente, creado: false };
  }

  const registro = await repo.save(repo.create(datos));
  console.log(`  ✅ ${etiqueta} creado.`);
  return { registro, creado: true };
}

async function seedUiBase(ds: DataSource): Promise<void> {
  const versionRepo = ds.getRepository(UiVersionConfig);

  if (!(await exists(versionRepo, { id: 1 }))) {
    await versionRepo.save(versionRepo.create({ id: 1, version: 1 }));
    console.log('  ✅ UiVersionConfig inicializada (id = 1).');
  } else {
    console.log('  ⏭️  UiVersionConfig ya existe — omitida.');
  }

  const iconoRepo = ds.getRepository(UiIconoPermitido);
  let nuevos = 0;

  for (const nombre of UI_ICONOS) {
    const existente = await iconoRepo.findOne({ where: { nombre } });

    if (!existente) {
      await iconoRepo.save(iconoRepo.create({ nombre, activo: true }));
      nuevos += 1;
    } else if (!existente.activo) {
      await iconoRepo.update({ nombre }, { activo: true });
    }
  }

  console.log(
    `  ✅ Íconos permitidos: ${UI_ICONOS.length} revisados, ${nuevos} nuevos.`,
  );
}

/**
 * Pantalla piloto CONFIG_CATALOGOS (menú creado previamente).
 *
 * Reutiliza los endpoints existentes de catálogos y sus permisos CRUD; solo
 * crea CATALOGO_LEER si no existía (se declara en PERMISOS).
 */
async function seedUiPantallaCatalogos(ds: DataSource): Promise<void> {
  const menu = await ds
    .getRepository(Menu)
    .findOne({ where: { pathWeb: '/config/catalogos' } });

  if (!menu) {
    console.warn(
      '  ⚠️  No existe el menú /config/catalogos — pantalla CONFIG_CATALOGOS omitida.',
    );
    return;
  }

  const permisos = new Map(
    (await ds.getRepository(Permiso).find()).map((p) => [p.codigo, p.id]),
  );
  const permiso = (codigo: string): string | null => permisos.get(codigo) ?? null;

  const requeridos = [
    'CATALOGO_LEER',
    'CATALOGO_CREAR',
    'CATALOGO_EDITAR',
    'CATALOGO_ELIMINAR',
  ];
  const faltantes = requeridos.filter((codigo) => !permisos.has(codigo));

  if (faltantes.length > 0) {
    console.warn(
      `  ⚠️  Faltan permisos (${faltantes.join(', ')}) — pantalla CONFIG_CATALOGOS omitida.`,
    );
    return;
  }

  const pantallaRepo = ds.getRepository(UiPantalla);
  const accionRepo = ds.getRepository(UiAccion);
  const botonRepo = ds.getRepository(UiBoton);
  const filtroRepo = ds.getRepository(UiFiltro);
  const cuerpoRepo = ds.getRepository(UiCuerpo);
  const columnaRepo = ds.getRepository(UiTablaColumna);

  let cambios = 0;

  const { registro: pantalla, creado } = await crearSiNoExiste(
    pantallaRepo,
    { codigo: 'CONFIG_CATALOGOS' },
    {
      id: IDS.uiPantallaCatalogos,
      codigo: 'CONFIG_CATALOGOS',
      menuId: menu.id,
      tipo: 'GENERICA',
      layout: 'CRUD_ESTANDAR',
      tituloOverride: 'Catálogos Maestros',
      iconoOverride: 'database',
      mostrarBreadcrumb: true,
      mostrarEncabezado: true,
      mostrarFiltros: true,
      orden: 0,
      visible: true,
      activo: true,
    },
    'Pantalla UI "CONFIG_CATALOGOS"',
  );

  if (creado) cambios += 1;

  if (!pantalla.menuId) {
    await pantallaRepo.update({ id: pantalla.id }, { menuId: menu.id });
    console.log('  🔗 Pantalla CONFIG_CATALOGOS vinculada al menú de catálogos.');
    cambios += 1;
  }

  const acciones = [
    {
      id: IDS.uiAccionAbrirCatalogo,
      codigo: 'ABRIR_CATALOGO',
      descripcion: 'Abre el formulario de creación de catálogo',
      tipo: 'ABRIR_MODAL',
      ejecucion: 'CLIENTE',
      manejadorCodigo: 'CatalogoFormModal',
      endpoint: '/v1/catalogos',
      metodoHttp: 'POST',
      requiereConfirmacion: false,
    },
    {
      id: IDS.uiAccionEditarCatalogo,
      codigo: 'EDITAR_CATALOGO',
      descripcion: 'Abre el formulario de edición de catálogo',
      tipo: 'ABRIR_MODAL',
      ejecucion: 'CLIENTE',
      manejadorCodigo: 'CatalogoFormModal',
      endpoint: '/v1/catalogos/:id',
      metodoHttp: 'PATCH',
      requiereConfirmacion: false,
    },
    {
      id: IDS.uiAccionEliminarCatalogo,
      codigo: 'ELIMINAR_CATALOGO',
      descripcion: 'Elimina lógicamente un catálogo',
      tipo: 'CONFIRMAR_ELIMINACION',
      ejecucion: 'SERVIDOR',
      manejadorCodigo: null,
      endpoint: '/v1/catalogos/:id',
      metodoHttp: 'DELETE',
      requiereConfirmacion: true,
      confirmacionTitulo: 'Eliminar catálogo',
      confirmacionTexto:
        'El catálogo se eliminará lógicamente. No es posible si tiene opciones o catálogos hijos.',
    },
  ];

  const accionId = new Map<string, string>();

  for (const accion of acciones) {
    const resultado = await crearSiNoExiste(
      accionRepo,
      { codigo: accion.codigo },
      { ...accion, activo: true },
      `Acción UI "${accion.codigo}"`,
    );
    accionId.set(accion.codigo, resultado.registro.id);
    if (resultado.creado) cambios += 1;
  }

  const botones = [
    {
      id: IDS.uiBotonNuevo,
      codigo: 'NUEVO',
      etiqueta: 'Nuevo catálogo',
      icono: 'plus',
      variante: 'PRIMARY',
      ambito: 'CABECERA',
      orden: 1,
      accionId: accionId.get('ABRIR_CATALOGO'),
      permisoId: permiso('CATALOGO_CREAR'),
      tooltip: 'Crear un catálogo maestro',
    },
    {
      id: IDS.uiBotonEditar,
      codigo: 'EDITAR',
      etiqueta: 'Editar',
      icono: 'square-pen',
      variante: 'SECONDARY',
      ambito: 'FILA',
      orden: 1,
      accionId: accionId.get('EDITAR_CATALOGO'),
      permisoId: permiso('CATALOGO_EDITAR'),
      tooltip: 'Editar el catálogo',
    },
    {
      id: IDS.uiBotonEliminar,
      codigo: 'ELIMINAR',
      etiqueta: 'Eliminar',
      icono: 'trash-2',
      variante: 'DANGER',
      ambito: 'FILA',
      orden: 2,
      accionId: accionId.get('ELIMINAR_CATALOGO'),
      permisoId: permiso('CATALOGO_ELIMINAR'),
      tooltip: 'Eliminar el catálogo',
    },
  ];

  for (const boton of botones) {
    const resultado = await crearSiNoExiste(
      botonRepo,
      { pantallaId: pantalla.id, codigo: boton.codigo },
      {
        ...boton,
        pantallaId: pantalla.id,
        soloEscritorio: false,
        visible: true,
        activo: true,
      },
      `Botón UI "${boton.codigo}"`,
    );
    if (resultado.creado) cambios += 1;
  }

  const resultadoFiltro = await crearSiNoExiste(
    filtroRepo,
    { pantallaId: pantalla.id, codigo: 'BUSCAR' },
    {
      id: IDS.uiFiltroBuscar,
      pantallaId: pantalla.id,
      codigo: 'BUSCAR',
      etiqueta: 'Buscar',
      tipoControl: 'TEXTO',
      campoQuery: 'busqueda',
      operador: 'LIKE',
      orden: 1,
      placeholder: 'Buscar por código, nombre o descripción',
      fuenteTipo: 'ENDPOINT',
      fuenteRef: '/v1/catalogos',
      limpiarSiNoCoincide: true,
      visible: true,
      activo: true,
    },
    'Filtro UI "BUSCAR"',
  );
  if (resultadoFiltro.creado) cambios += 1;

  const resultadoCuerpo = await crearSiNoExiste(
    cuerpoRepo,
    { pantallaId: pantalla.id, codigo: 'PRINCIPAL' },
    {
      id: IDS.uiCuerpoPrincipal,
      pantallaId: pantalla.id,
      codigo: 'PRINCIPAL',
      titulo: 'Catálogos',
      tipo: 'TABLA',
      endpointDatos: '/v1/catalogos',
      metodoDatos: 'GET',
      paginado: true,
      campoIdFila: 'id',
      campoTotal: 'metadata.total',
      ordenPorDefecto: 'nombre',
      permisoId: permiso('CATALOGO_LEER'),
      orden: 1,
      esPredeterminado: true,
      visible: true,
      activo: true,
    },
    'Cuerpo UI "PRINCIPAL"',
  );
  if (resultadoCuerpo.creado) cambios += 1;

  const columnas = [
    {
      id: IDS.uiColCodigo,
      codigo: 'CODIGO',
      etiqueta: 'Código',
      origen: 'CAMPO',
      campoCodigo: 'codigo',
      tipoDato: 'CODIGO',
      alineacion: 'IZQ',
      anchoPx: 160,
      orden: 1,
    },
    {
      id: IDS.uiColNombre,
      codigo: 'NOMBRE',
      etiqueta: 'Nombre',
      origen: 'CAMPO',
      campoCodigo: 'nombre',
      tipoDato: 'TEXTO',
      alineacion: 'IZQ',
      orden: 2,
    },
    {
      id: IDS.uiColDescripcion,
      codigo: 'DESCRIPCION',
      etiqueta: 'Descripción',
      origen: 'CAMPO',
      campoCodigo: 'descripcion',
      tipoDato: 'TEXTO',
      alineacion: 'IZQ',
      orden: 3,
    },
    {
      id: IDS.uiColActivo,
      codigo: 'ACTIVO',
      etiqueta: 'Activo',
      origen: 'CAMPO',
      campoCodigo: 'activo',
      tipoDato: 'BOOLEAN_SWITCH',
      alineacion: 'CENTRO',
      anchoPx: 110,
      orden: 4,
    },
  ];

  for (const columna of columnas) {
    const resultado = await crearSiNoExiste(
      columnaRepo,
      { cuerpoId: resultadoCuerpo.registro.id, codigo: columna.codigo },
      {
        ...columna,
        cuerpoId: resultadoCuerpo.registro.id,
        visible: true,
        activo: true,
      },
      `Columna UI "${columna.codigo}"`,
    );
    if (resultado.creado) cambios += 1;
  }

  if (cambios > 0) {
    await ds.query(`
      UPDATE [ui].[UiVersionConfig]
        SET [version] = [version] + 1, [updated_at] = getdate()
        WHERE [id] = 1;
    `);
    console.log(
      `  🔄 Versión UI incrementada por ${cambios} registro(s) del piloto.`,
    );
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────
async function main(): Promise<void> {
  console.log('\n🌱 Iniciando seed de datos iniciales...\n');

  const ds = await bootstrap();
  console.log('📡 Conexión a base de datos establecida.\n');

  try {
    console.log('── Roles ──');
    await seedRoles(ds);

    console.log('\n── Sucursales ──');
    await seedSucursales(ds);

    console.log('\n── Puestos ──');
    await seedPuestos(ds);

    console.log('\n── Tipos de usuario ──');
    await seedTiposUsuario(ds);

    console.log('\n── Config (módulos) ──');
    await seedConfigModulos(ds);

    console.log('\n── Config (funcionalidades) ──');
    await seedFuncionalidades(ds);

    console.log('\n── Catálogos maestros ──');
    await seedCatalogos(ds);

    console.log('\n── Catálogos maestros (opciones) ──');
    await seedCatalogoOpciones(ds);

    console.log('\n── Estructura organizacional (puestos) ──');
    await seedPuestosOrganizacionales(ds);

    console.log('\n── Configuración General ──');
    await seedConfigGeneral(ds);

    console.log('\n── Usuarios ──');
    await seedAdminUsers(ds);

    console.log('\n── Menús ──');
    await seedMenus(ds);

    console.log('\n── Accesos (Admin) ──');
    await seedAccesos(ds);

    console.log('\n── Permisos ──');
    await seedPermisos(ds);

    console.log('\n── Permisos-Rol (Admin) ──');
    await seedPermisosRol(ds);

    console.log('\n── UI (versión e íconos permitidos) ──');
    await seedUiBase(ds);

    console.log('\n── UI (pantalla piloto CONFIG_CATALOGOS) ──');
    await seedUiPantallaCatalogos(ds);

    console.log('\n── Config (parámetros) ──');
    await seedConfig(ds);

    console.log('\n── Keys ──');
    await seedKeys(ds);

    console.log('\n✅ Seed completado exitosamente.\n');
  } catch (error) {
    console.error('\n❌ Error durante el seed:', error);
    process.exitCode = 1;
  } finally {
    await ds.destroy();
  }
}

main();
