import { Body, Module, Post } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { EntitiesProvider } from 'database/entities/entities.provider';
import { DatabaseModule } from 'database/database.module';
import { JwtModule } from '@nestjs/jwt';
import { envs } from 'src/config';
import { RolesController } from './roles/roles.controller';
import { RolesService } from './roles/roles.service';
import { UsuariosController } from './usuarios/usuarios.controller';
import { UsuariosService } from './usuarios/usuarios.service';
import { PuestosController } from './puestos/puestos.controller';
import { PuestosService } from './puestos/puestos.service';
import { ApiKeysController } from './api-keys/api-keys.controller';
import { ApiKeysService } from './api-keys/api-keys.service';
import { MenuController } from './menu/menu.controller';
import { MenuService } from './menu/menu.service';
import { AccesosController } from './accesos/accesos.controller';
import { AccesosService } from './accesos/accesos.service';
import { ConfigController } from './config/config.controller';
import { ConfigService } from './config/config.service';
import { ConfigModulosController } from './config/modulos/config-modulos.controller';
import { ConfigModulosService } from './config/modulos/config-modulos.service';
import { FuncionalidadesController } from './config/funcionalidades/funcionalidades.controller';
import { FuncionalidadesService } from './config/funcionalidades/funcionalidades.service';
import { SucursalController } from './sucursal/sucursal.controller';
import { SucursalService } from './sucursal/sucursal.service';
import { PermisosController } from './permisos/permisos.controller';
import { PermisoService } from './permisos/permiso.service';
import { PermisoRolService } from './permisos/permiso-rol.service';
import { PermisoUsuarioService } from './permisos/permiso-usuario.service';
import { BitacoraController } from './bitacora/bitacora.controller';
import { BitacoraService } from './bitacora/bitacora.service';
import { AuthorizationExecutorService } from './usuarios/authorization-executor.service';
import { TiposUsuarioController } from './tipos-usuario/tipos-usuario.controller';
import { TiposUsuarioService } from './tipos-usuario/tipos-usuario.service';

@Module({
  imports: [
    DatabaseModule,
    DiscoveryModule, // <-- AGREGADO AQUÍ PARA HABILITAR EL ESCANEO DE RUTAS
    JwtModule.register({
      global: true,
      secret: envs.jwtSecret,
      signOptions: { expiresIn: envs.tokenExpiration }, // Configura el tiempo de expiración del token
    }),
  ],
  controllers: [
    AuthController,
    RolesController,
    UsuariosController,
    PuestosController,
    ApiKeysController,
    MenuController,
    AccesosController,
    ConfigController,
    ConfigModulosController,
    FuncionalidadesController,
    SucursalController,
    PermisosController,
    BitacoraController,
    TiposUsuarioController,
  ],
  providers: [
    ...EntitiesProvider,
    AuthService,
    RolesService,
    UsuariosService,
    PuestosService,
    ApiKeysService,
    MenuService,
    AccesosService,
    ConfigService,
    ConfigModulosService,
    FuncionalidadesService,
    SucursalService,
    PermisoService,
    PermisoRolService,
    PermisoUsuarioService,
    BitacoraService,
    AuthorizationExecutorService,
    TiposUsuarioService,
  ],
  exports: [
    ...EntitiesProvider,
    JwtModule,
    AuthorizationExecutorService,
  ]
})
export class AuthModule {}
