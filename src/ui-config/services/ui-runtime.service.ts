import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Repository } from 'typeorm';
import { Menu } from 'database/entities/menu.entity';
import { Permiso } from 'database/entities/permisos/permiso.entity';
import { PermisoRol } from 'database/entities/permisos/permiso-rol.entity';
import { PermisoUsuario } from 'database/entities/permisos/permiso-usuario.entity';
import { Usuario } from 'database/entities/usuario.entity';
import { UiAccion } from 'database/entities/ui/ui-accion.entity';
import { UiBoton } from 'database/entities/ui/ui-boton.entity';
import { UiCuerpo } from 'database/entities/ui/ui-cuerpo.entity';
import { UiFiltro } from 'database/entities/ui/ui-filtro.entity';
import { UiPantalla } from 'database/entities/ui/ui-pantalla.entity';
import { UiTablaColumna } from 'database/entities/ui/ui-tabla-columna.entity';
import { BaseService } from 'src/common';
import { UiBitacoraService } from './ui-bitacora.service';

type ElementoConPermiso = { permisoId?: string | null };

/**
 * Resolución de la configuración UI para el frontend.
 *
 * Los permisos efectivos se calculan en el servidor con la misma precedencia
 * que `PermissionsGuard`:
 *   1. Rol `esAdmin` -> todos los permisos activos.
 *   2. Excepción por usuario (`Permiso_Usuario.permitido`) sobre el rol.
 *   3. Asignación por rol (`Permiso_Rol`).
 * Solo se consideran permisos con `Permiso.activo = 1`.
 *
 * Los elementos sin permiso concedido se excluyen del payload. Un elemento sin
 * `permisoId` es puramente de UI y se conserva.
 */
@Injectable()
export class UiRuntimeService extends BaseService {
  protected readonly logger = new Logger(UiRuntimeService.name);

  constructor(
    @Inject('UI_PANTALLA_REPOSITORY')
    private readonly pantallaRepository: Repository<UiPantalla>,
    @Inject('UI_ACCION_REPOSITORY')
    private readonly accionRepository: Repository<UiAccion>,
    @Inject('UI_BOTON_REPOSITORY')
    private readonly botonRepository: Repository<UiBoton>,
    @Inject('UI_FILTRO_REPOSITORY')
    private readonly filtroRepository: Repository<UiFiltro>,
    @Inject('UI_CUERPO_REPOSITORY')
    private readonly cuerpoRepository: Repository<UiCuerpo>,
    @Inject('UI_TABLA_COLUMNA_REPOSITORY')
    private readonly columnaRepository: Repository<UiTablaColumna>,
    @Inject('PERMISO_REPOSITORY')
    private readonly permisoRepository: Repository<Permiso>,
    @Inject('PERMISO_ROL_REPOSITORY')
    private readonly permisoRolRepository: Repository<PermisoRol>,
    @Inject('PERMISO_USUARIO_REPOSITORY')
    private readonly permisoUsuarioRepository: Repository<PermisoUsuario>,
    @Inject('MENU_REPOSITORY')
    private readonly menuRepository: Repository<Menu>,
    private readonly bitacoraService: UiBitacoraService,
  ) {
    super();
  }

  /** GET /ui/pantallas/por-codigo/:codigo */
  porCodigo(codigo: string, usuario: Usuario) {
    return this.resolver({ codigo: codigo.trim().toUpperCase() }, usuario);
  }

  /** GET /ui/pantallas/por-menu/:menuId */
  porMenu(menuId: string, usuario: Usuario) {
    return this.resolver({ menuId }, usuario);
  }

  private async resolver(
    criterio: { codigo?: string; menuId?: string },
    usuario: Usuario,
  ) {
    try {
      const pantalla = await this.pantallaRepository.findOne({
        where: { ...criterio, activo: true },
      });

      if (!pantalla) {
        this.error(
          'UI-40',
          'No existe una pantalla activa con el criterio solicitado.',
        );
      }

      const [permisos, version] = await Promise.all([
        this.permisosEfectivos(usuario),
        this.bitacoraService.versionActual(),
      ]);

      const [botones, filtros, cuerpos] = await Promise.all([
        this.botonRepository.find({
          where: { pantallaId: pantalla.id, activo: true, visible: true },
        }),
        this.filtroRepository.find({
          where: { pantallaId: pantalla.id, activo: true, visible: true },
        }),
        this.cuerpoRepository.find({
          where: { pantallaId: pantalla.id, activo: true, visible: true },
        }),
      ]);

      const botonesPermitidos = this.filtrarPorPermiso(botones, permisos);
      const filtrosPermitidos = this.filtrarPorPermiso(filtros, permisos);
      const cuerposPermitidos = this.filtrarPorPermiso(cuerpos, permisos);

      const acciones = await this.resolverAcciones(
        botonesPermitidos,
        cuerposPermitidos,
      );
      const cuerposConColumnas = await Promise.all(
        cuerposPermitidos.map(async (cuerpo) => {
          const columnas = await this.columnaRepository.find({
            where: { cuerpoId: cuerpo.id, activo: true, visible: true },
          });

          return {
            ...this.conPermisoCodigo(cuerpo, permisos),
            columnas: this.ordenar(
              this.filtrarPorPermiso(columnas, permisos),
            ).map((columna) => this.conPermisoCodigo(columna, permisos)),
          };
        }),
      );

      const menu = pantalla.menuId
        ? await this.menuRepository.findOne({ where: { id: pantalla.menuId } })
        : null;

      return this.customSuccessResponse(
        {
          version: version.version,
          actualizadoEn: version.updated_at,
          pantalla,
          menu: menu
            ? {
                id: menu.id,
                label: menu.label,
                pathWeb: menu.pathWeb ?? null,
                icono: menu.icono,
                parentMenuId: menu.parentMenuId ?? null,
              }
            : null,
          breadcrumb: menu ? await this.breadcrumb(menu) : [],
          acciones,
          botones: this.ordenar(botonesPermitidos).map((boton) =>
            this.conPermisoCodigo(boton, permisos),
          ),
          filtros: this.ordenar(filtrosPermitidos).map((filtro) =>
            this.conPermisoCodigo(filtro, permisos),
          ),
          cuerpos: this.ordenar(cuerposConColumnas),
        },
        null,
        HttpStatus.OK,
        'Configuración de pantalla resuelta correctamente',
        'ui/pantallas',
      );
    } catch (error) {
      this.relanzar(error, 'UI-41', 'Error resolviendo la configuración UI');
    }
  }

  /**
   * Permisos efectivos del usuario con la precedencia del guard.
   * Devuelve el mapa `permisoId -> Permiso` solo de permisos activos.
   */
  private async permisosEfectivos(
    usuario: Usuario,
  ): Promise<Map<string, Permiso>> {
    const activos = await this.permisoRepository.find({
      where: { activo: true },
    });

    const mapa = new Map<string, Permiso>();

    if (usuario.rol?.esAdmin === true) {
      for (const permiso of activos) mapa.set(permiso.id, permiso);
      return mapa;
    }

    const [porRol, porUsuario] = await Promise.all([
      this.permisoRolRepository.find({ where: { rolId: usuario.rolId } }),
      this.permisoUsuarioRepository.find({
        where: { usuarioId: usuario.id },
      }),
    ]);

    const concedidos = new Set(porRol.map((fila) => fila.permisoId));

    for (const excepcion of porUsuario) {
      if (excepcion.permitido) concedidos.add(excepcion.permisoId);
      else concedidos.delete(excepcion.permisoId);
    }

    for (const permiso of activos) {
      if (concedidos.has(permiso.id)) mapa.set(permiso.id, permiso);
    }

    return mapa;
  }

  /**
   * Acciones que expone la pantalla:
   *  - las referenciadas por sus botones visibles/permitidos;
   *  - acciones `ALTERNAR_ESTADO` activas cuyo endpoint pertenece al endpoint de
   *    datos de algún cuerpo de la pantalla (el switch de columna no tiene botón).
   */
  private async resolverAcciones(
    botones: UiBoton[],
    cuerpos: UiCuerpo[] = [],
  ): Promise<UiAccion[]> {
    const ids = Array.from(new Set(botones.map((boton) => boton.accionId)));
    const porId = new Map<string, UiAccion>();

    if (ids.length > 0) {
      const accionesBotones = await this.accionRepository.find({
        where: ids.map((id) => ({ id, activo: true })),
      });
      for (const accion of accionesBotones) porId.set(accion.id, accion);
    }

    const basesDatos = new Set(
      cuerpos
        .map((cuerpo) => this.baseEndpoint(cuerpo.endpointDatos))
        .filter(Boolean),
    );

    if (basesDatos.size > 0) {
      const alternar = await this.accionRepository.find({
        where: { tipo: 'ALTERNAR_ESTADO', activo: true },
      });
      for (const accion of alternar) {
        if (basesDatos.has(this.baseEndpoint(accion.endpoint))) {
          porId.set(accion.id, accion);
        }
      }
    }

    return Array.from(porId.values()).sort((a, b) =>
      a.codigo.localeCompare(b.codigo),
    );
  }

  /** Ruta base sin querystring ni sufijo `/:id`, en minúsculas. */
  private baseEndpoint(endpoint: string | null | undefined): string {
    if (!endpoint) return '';
    return endpoint
      .trim()
      .toLowerCase()
      .split('?')[0]
      .replace(/\/:id\b.*$/, '')
      .replace(/\/+$/, '');
  }

  /** Recorre `Menu.parentMenuId` hasta la raíz y devuelve raíz -> hoja. */
  private async breadcrumb(menu: Menu): Promise<
    Array<{
      id: string;
      label: string;
      pathWeb: string | null;
      icono: string;
      orden: number;
    }>
  > {
    const cadena: Menu[] = [menu];
    let actual: Menu | null = menu;
    let profundidad = 0;

    while (actual?.parentMenuId && profundidad < 50) {
      actual = await this.menuRepository.findOne({
        where: { id: actual.parentMenuId },
      });

      if (!actual) break;
      if (cadena.some((item) => item.id === actual!.id)) break;

      cadena.push(actual);
      profundidad += 1;
    }

    return cadena.reverse().map((item) => ({
      id: item.id,
      label: item.label,
      pathWeb: item.pathWeb ?? null,
      icono: item.icono,
      orden: item.orden,
    }));
  }

  private filtrarPorPermiso<T extends object>(
    elementos: T[],
    permisos: Map<string, Permiso>,
  ): T[] {
    return elementos.filter((elemento) => {
      const permisoId = (elemento as ElementoConPermiso).permisoId;
      return !permisoId || permisos.has(permisoId);
    });
  }

  private conPermisoCodigo<T extends object>(
    elemento: T,
    permisos: Map<string, Permiso>,
  ): T & { permisoCodigo?: string } {
    const permisoId = (elemento as ElementoConPermiso).permisoId;
    const permiso = permisoId ? permisos.get(permisoId) : undefined;

    return permiso
      ? { ...elemento, permisoCodigo: permiso.codigo }
      : { ...elemento };
  }

  private ordenar<T extends { orden?: number | null; codigo?: string }>(
    elementos: T[],
  ): T[] {
    return [...elementos].sort((a, b) => {
      const ordenA = a.orden ?? 0;
      const ordenB = b.orden ?? 0;
      if (ordenA !== ordenB) return ordenA - ordenB;
      return String(a.codigo ?? '').localeCompare(String(b.codigo ?? ''));
    });
  }

  private error(codigo: string, mensaje: string): never {
    throw new HttpException(
      {
        statusCode: HttpStatus.NOT_FOUND,
        success: false,
        message: `(${codigo}) ${mensaje}`,
      },
      HttpStatus.NOT_FOUND,
    );
  }

  private relanzar(error: unknown, codigo: string, mensaje: string): never {
    if (error instanceof HttpException) {
      throw error;
    }

    if (
      !!error &&
      typeof error === 'object' &&
      !!(error as { statusCode?: number }).statusCode &&
      (error as { success?: boolean }).success === false
    ) {
      const custom = error as {
        statusCode: number;
        success: boolean;
        message?: string;
      };
      throw new HttpException(custom, custom.statusCode);
    }

    this.customThrowError(error, codigo, mensaje);
  }
}
