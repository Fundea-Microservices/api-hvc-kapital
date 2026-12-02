import { DataSource } from 'typeorm';
import {
  Usuario, Rol, Keys, Menu, Acceso, Config,
  Modulo, Funcionalidad,
  Puesto, Sucursal, Permiso, PermisoRol,
  PermisoUsuario, BitacoraAutorizacion, Carousel, TipoUsuario,
  Dispositivo, SesionApp,
  Catalogo, CatalogoOpciones,
  ConfigGeneral, BitacoraConfigGeneral,
  PuestoOrganizacional,
} from './index';

const entities = [
  { token: 'USUARIO_REPOSITORY', entity: Usuario },
  { token: 'ROL_REPOSITORY', entity: Rol },
  { token: 'KEYS_REPOSITORY', entity: Keys },
  { token: 'MENU_REPOSITORY', entity: Menu },
  { token: 'ACCESO_REPOSITORY', entity: Acceso },
  { token: 'CONFIG_REPOSITORY', entity: Config },
  { token: 'MODULO_REPOSITORY', entity: Modulo },
  { token: 'FUNCIONALIDAD_REPOSITORY', entity: Funcionalidad },
  { token: 'PUESTO_REPOSITORY', entity: Puesto },
  { token: 'SUCURSAL_REPOSITORY', entity: Sucursal },
  { token: 'PERMISO_REPOSITORY', entity: Permiso },
  { token: 'PERMISO_ROL_REPOSITORY', entity: PermisoRol },
  { token: 'PERMISO_USUARIO_REPOSITORY', entity: PermisoUsuario },
  { token: 'BITACORA_AUTORIZACION_REPOSITORY', entity: BitacoraAutorizacion },
  { token: 'CAROUSEL_REPOSITORY', entity: Carousel },
  { token: 'TIPO_USUARIO_REPOSITORY', entity: TipoUsuario },
  { token: 'DISPOSITIVO_REPOSITORY', entity: Dispositivo },
  { token: 'SESION_APP_REPOSITORY', entity: SesionApp },
  { token: 'CATALOGO_REPOSITORY', entity: Catalogo },
  { token: 'CATALOGO_OPCIONES_REPOSITORY', entity: CatalogoOpciones },
  { token: 'CONFIG_GENERAL_REPOSITORY', entity: ConfigGeneral },
  { token: 'BITACORA_CONFIG_GENERAL_REPOSITORY', entity: BitacoraConfigGeneral },
  { token: 'PUESTO_ORGANIZACIONAL_REPOSITORY', entity: PuestoOrganizacional },
];

export const EntitiesProvider = entities.map(({ token, entity }) => ({
  provide: token,
  useFactory: (dataSource: DataSource) => dataSource.getRepository(entity),
  inject: ['DATA_SOURCE_SQLSERVER'],
}));