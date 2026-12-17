import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { EntityManager, EntityTarget, Repository } from 'typeorm';
import { Menu } from 'database/entities/menu.entity';
import { Permiso } from 'database/entities/permisos/permiso.entity';
import { UiAccion } from 'database/entities/ui/ui-accion.entity';
import { UiBitacoraConfig } from 'database/entities/ui/ui-bitacora-config.entity';
import { UiBoton } from 'database/entities/ui/ui-boton.entity';
import { UiCuerpo } from 'database/entities/ui/ui-cuerpo.entity';
import { UiFiltro } from 'database/entities/ui/ui-filtro.entity';
import { UiIconoPermitido } from 'database/entities/ui/ui-icono-permitido.entity';
import { UiPantalla } from 'database/entities/ui/ui-pantalla.entity';
import { UiTablaColumna } from 'database/entities/ui/ui-tabla-columna.entity';
import { BaseService } from 'src/common';
import { ExecutionContextCls } from 'src/common/validators/execution-context';
import { AuthorizationExecutorService } from 'src/auth/usuarios/authorization-executor.service';
import { PaginationUiConfigDto } from '../dto';
import { UiBitacoraService } from './ui-bitacora.service';

export type RecursoUi =
  | 'pantallas'
  | 'acciones'
  | 'botones'
  | 'filtros'
  | 'cuerpos'
  | 'columnas'
  | 'iconos';

interface RecursoUiConfig {
  /** Nombre de la entidad tal como se guarda en la bitácora. */
  entidad: string;
  repository: Repository<any>;
  idPropiedad: 'id' | 'nombre';
  camposBusqueda: string[];
  orden: Record<string, 'ASC' | 'DESC'>;
  softDelete: boolean;
}

/** Fila genérica de configuración UI (las PK son uuid o el nombre del ícono). */
type UiRegistro = { id: string; nombre: string; [key: string]: any };

const RUTA_BASE = 'ui/admin';

/**
 * CRUD administrativo de la configuración de frontend dinámico.
 *
 * Todas las escrituras se ejecutan en una transacción que:
 *   1. registra el evento en `ui.UiBitacoraConfig` (usuario = solicitante),
 *   2. incrementa `ui.UiVersionConfig.version`.
 *
 * Si el permiso de la ruta tiene `requires_auth`, el flujo 428 existente se
 * dispara antes de escribir y registra además `auth.BitacoraAutorizacion`.
 */
@Injectable()
export class UiAdminService extends BaseService {
  protected readonly logger = new Logger(UiAdminService.name);

  private readonly recursos: Record<RecursoUi, RecursoUiConfig>;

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
    @Inject('UI_ICONO_PERMITIDO_REPOSITORY')
    private readonly iconoRepository: Repository<UiIconoPermitido>,
    @Inject('UI_BITACORA_CONFIG_REPOSITORY')
    private readonly bitacoraRepository: Repository<UiBitacoraConfig>,
    @Inject('PERMISO_REPOSITORY')
    private readonly permisoRepository: Repository<Permiso>,
    @Inject('MENU_REPOSITORY')
    private readonly menuRepository: Repository<Menu>,
    private readonly executor: AuthorizationExecutorService,
    private readonly bitacoraService: UiBitacoraService,
  ) {
    super();

    this.recursos = {
      pantallas: {
        entidad: 'UiPantalla',
        repository: this.pantallaRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'tituloOverride', 'componenteCodigo'],
        orden: { orden: 'ASC', codigo: 'ASC' },
        softDelete: true,
      },
      acciones: {
        entidad: 'UiAccion',
        repository: this.accionRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'descripcion'],
        orden: { codigo: 'ASC' },
        softDelete: true,
      },
      botones: {
        entidad: 'UiBoton',
        repository: this.botonRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'etiqueta', 'visibleSiCampo'],
        orden: { orden: 'ASC', codigo: 'ASC' },
        softDelete: true,
      },
      filtros: {
        entidad: 'UiFiltro',
        repository: this.filtroRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'etiqueta', 'campoQuery'],
        orden: { orden: 'ASC', codigo: 'ASC' },
        softDelete: true,
      },
      cuerpos: {
        entidad: 'UiCuerpo',
        repository: this.cuerpoRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'titulo', 'endpointDatos'],
        orden: { orden: 'ASC', codigo: 'ASC' },
        softDelete: true,
      },
      columnas: {
        entidad: 'UiTablaColumna',
        repository: this.columnaRepository,
        idPropiedad: 'id',
        camposBusqueda: ['codigo', 'etiqueta', 'campoCodigo'],
        orden: { orden: 'ASC', codigo: 'ASC' },
        softDelete: true,
      },
      iconos: {
        entidad: 'UiIconoPermitido',
        repository: this.iconoRepository,
        idPropiedad: 'nombre',
        camposBusqueda: ['nombre'],
        orden: { nombre: 'ASC' },
        softDelete: false,
      },
    };
  }

  /** GET /ui/admin/bitacora */
  findAllBitacora(paginationDto: PaginationUiConfigDto) {
    return this.bitacoraService.findAll(paginationDto);
  }

  /** GET /ui/admin/:recurso */
  async findAll(recurso: RecursoUi, paginationDto: PaginationUiConfigDto) {
    const config = this.obtenerRecurso(recurso);

    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        pantallaId,
        cuerpoId,
        activo,
        entidad,
        registroId,
      } = paginationDto;

      const qb = config.repository.createQueryBuilder('r');

      if (busqueda) {
        const campos = config.camposBusqueda;
        qb.andWhere(
          campos
            .map((campo) => `r.${campo} LIKE :busqueda`)
            .join(' OR ')
            .replace(/^(.*)$/, '($1)'),
          { busqueda: `%${busqueda}%` },
        );
      }

      const columnasFiltrables = new Set(
        config.repository.metadata.columns.map(
          (columna) => columna.propertyName,
        ),
      );

      if (pantallaId && columnasFiltrables.has('pantallaId')) {
        qb.andWhere('r.pantallaId = :pantallaId', { pantallaId });
      }

      if (cuerpoId && columnasFiltrables.has('cuerpoId')) {
        qb.andWhere('r.cuerpoId = :cuerpoId', { cuerpoId });
      }

      if (activo !== undefined && columnasFiltrables.has('activo')) {
        qb.andWhere('r.activo = :activo', { activo });
      }

      if (entidad && columnasFiltrables.has('entidad')) {
        qb.andWhere('r.entidad = :entidad', { entidad });
      }

      if (registroId && columnasFiltrables.has('registroId')) {
        qb.andWhere('r.registroId = :registroId', { registroId });
      }

      for (const [campo, direccion] of Object.entries(config.orden)) {
        qb.addOrderBy(`r.${campo}`, direccion);
      }

      if (!todos) {
        qb.skip((page - 1) * limit).take(limit);
      }

      const [data, total] = await qb.getManyAndCount();

      const metadata = todos
        ? { total, page: 1, limit: total }
        : { total, page, limit };

      return this.customSuccessResponse(
        data,
        metadata,
        HttpStatus.OK,
        'Registros de configuración UI listados correctamente',
        `${RUTA_BASE}/${recurso}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-02', 'Error listando la configuración UI');
    }
  }

  /** GET /ui/admin/:recurso/:id */
  async findOne(recurso: RecursoUi, id: string) {
    const config = this.obtenerRecurso(recurso);

    try {
      const registro = await this.obtenerRegistro(config, id);

      return this.customSuccessResponse(
        registro,
        null,
        HttpStatus.OK,
        'Registro de configuración UI encontrado',
        `${RUTA_BASE}/${recurso}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-03', 'Error obteniendo la configuración UI');
    }
  }

  /** POST /ui/admin/:recurso */
  async create(
    recurso: RecursoUi,
    dto: Record<string, any>,
    usuarioId: string,
  ) {
    const config = this.obtenerRecurso(recurso);
    const datos = this.limpiarPayload(dto);
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      await this.validarRecurso(recurso, datos, config.repository.manager);

      // PUNTO DE CONTROL: validaciones completadas, antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const guardado = await config.repository.manager.transaction(
        async (manager) => {
          await this.validarRecurso(recurso, datos, manager);

          const repo = manager.getRepository(
            config.repository.target as EntityTarget<UiRegistro>,
          );
          const entidad = repo.create(datos as Partial<UiRegistro>);
          const saved = await repo.save(entidad);

          await this.bitacoraService.registrarCambio(manager, {
            entidad: config.entidad,
            registroId: saved[config.idPropiedad],
            accion: 'INSERT',
            versionNueva: saved,
            usuarioId: solicitante,
          });

          return saved;
        },
      );

      return this.customSuccessResponse(
        guardado,
        null,
        HttpStatus.CREATED,
        'Registro de configuración UI creado correctamente',
        `${RUTA_BASE}/${recurso}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-04', 'Error creando la configuración UI');
    }
  }

  /** PATCH /ui/admin/:recurso/:id */
  async update(
    recurso: RecursoUi,
    id: string,
    dto: Record<string, any>,
    usuarioId: string,
  ) {
    const config = this.obtenerRecurso(recurso);
    const cambios = this.limpiarPayload(dto);
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      await this.obtenerRegistro(config, id);

      const guardado = await config.repository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(
            config.repository.target as EntityTarget<UiRegistro>,
          );
          const actual = await repo.findOne({
            where: { [config.idPropiedad]: id },
            lock: { mode: 'pessimistic_write' },
          });

          if (!actual) {
            this.error('UI-03', 'El registro de configuración UI no existe.');
          }

          const anterior = this.snapshot(actual);

          await this.validarRecurso(
            recurso,
            { ...anterior, ...cambios },
            manager,
            id,
          );

          Object.assign(actual, cambios);
          const saved = await repo.save(actual);

          await this.bitacoraService.registrarCambio(manager, {
            entidad: config.entidad,
            registroId: id,
            accion: 'UPDATE',
            versionAnterior: anterior,
            versionNueva: saved,
            usuarioId: solicitante,
          });

          return saved;
        },
      );

      return this.customSuccessResponse(
        guardado,
        null,
        HttpStatus.OK,
        'Registro de configuración UI actualizado correctamente',
        `${RUTA_BASE}/${recurso}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-05', 'Error actualizando la configuración UI');
    }
  }

  /** DELETE /ui/admin/:recurso/:id (borrado lógico salvo íconos) */
  async remove(recurso: RecursoUi, id: string, usuarioId: string) {
    const config = this.obtenerRecurso(recurso);
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      await this.obtenerRegistro(config, id);

      const eliminado = await config.repository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(
            config.repository.target as EntityTarget<UiRegistro>,
          );
          const actual = await repo.findOne({
            where: { [config.idPropiedad]: id },
            lock: { mode: 'pessimistic_write' },
          });

          if (!actual) {
            this.error('UI-03', 'El registro de configuración UI no existe.');
          }

          await this.validarEliminacion(recurso, actual, manager);

          const anterior = this.snapshot(actual);

          if (config.softDelete) {
            await repo.save({ ...actual, activo: false });
            await repo.softDelete(id);
          } else {
            await repo.remove(actual);
          }

          await this.bitacoraService.registrarCambio(manager, {
            entidad: config.entidad,
            registroId: id,
            accion: 'SOFT_DELETE',
            versionAnterior: anterior,
            usuarioId: solicitante,
          });

          return anterior;
        },
      );

      return this.customSuccessResponse(
        eliminado,
        null,
        HttpStatus.OK,
        'Registro de configuración UI eliminado correctamente',
        `${RUTA_BASE}/${recurso}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-06', 'Error eliminando la configuración UI');
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private obtenerRecurso(recurso: RecursoUi): RecursoUiConfig {
    const config = this.recursos[recurso];
    if (!config) {
      this.error('UI-01', `El recurso "${recurso}" no es válido.`);
    }
    return config;
  }

  private async obtenerRegistro(
    config: RecursoUiConfig,
    id: string,
  ): Promise<UiRegistro> {
    const registro = (await config.repository.findOne({
      where: { [config.idPropiedad]: id },
    })) as UiRegistro | null;

    if (!registro) {
      this.error('UI-03', 'El registro de configuración UI no existe.');
    }

    return registro;
  }

  /** Validaciones de negocio por recurso (creación y actualización). */
  private async validarRecurso(
    recurso: RecursoUi,
    datos: Record<string, any>,
    manager: EntityManager,
    idActual?: string,
  ): Promise<void> {
    switch (recurso) {
      case 'pantallas':
        await this.validarPantalla(datos, manager, idActual);
        break;
      case 'acciones':
        this.validarAccion(datos);
        break;
      case 'botones':
        await this.validarBoton(datos, manager);
        break;
      case 'filtros':
        await this.validarFiltro(datos, manager, idActual);
        break;
      case 'cuerpos':
        await this.validarCuerpo(datos, manager);
        break;
      case 'columnas':
        await this.validarColumna(datos, manager, idActual);
        break;
      case 'iconos':
        this.validarIconoEdicion(datos, idActual);
        break;
      default:
        break;
    }
  }

  private async validarPantalla(
    datos: Record<string, any>,
    manager: EntityManager,
    idActual?: string,
  ): Promise<void> {
    if (datos.tipo === 'ESPECIAL' && !datos.componenteCodigo) {
      this.error(
        'UI-10',
        'componenteCodigo es obligatorio cuando la pantalla es de tipo ESPECIAL.',
      );
    }

    await this.validarIcono(datos.iconoOverride, manager);

    if (datos.menuId) {
      const menu = await manager
        .getRepository(Menu)
        .findOne({ where: { id: String(datos.menuId) } });

      if (!menu) {
        this.error('UI-11', `El menú ${datos.menuId} no existe.`);
      }

      const pantallaRepo = manager.getRepository(UiPantalla);
      const duplicada = await pantallaRepo.findOne({
        where: { menuId: String(datos.menuId) },
      });

      if (duplicada && !this.mismoId(duplicada.id, idActual)) {
        this.error(
          'UI-12',
          'El menú seleccionado ya tiene una pantalla asociada (relación 1:1).',
        );
      }
    }
  }

  private validarAccion(datos: Record<string, any>): void {
    this.validarJson(datos.parametrosJson, 'parametrosJson');

    if (
      datos.ejecucion === 'SERVIDOR' &&
      (!datos.endpoint || !datos.metodoHttp)
    ) {
      this.error(
        'UI-13',
        'Las acciones con ejecucion = SERVIDOR requieren endpoint y metodoHttp.',
      );
    }
  }

  private async validarBoton(
    datos: Record<string, any>,
    manager: EntityManager,
  ): Promise<void> {
    await this.exigirExistencia(
      manager,
      UiPantalla,
      datos.pantallaId,
      'UI-14',
      'La pantalla indicada no existe.',
    );

    await this.exigirExistencia(
      manager,
      UiAccion,
      datos.accionId,
      'UI-15',
      'La acción indicada no existe.',
    );

    await this.validarCuerpoDePantalla(
      datos.cuerpoId,
      datos.pantallaId,
      manager,
      'UI-15-B',
    );

    await this.validarPermiso(datos.permisoId, manager);
    await this.validarIcono(datos.icono, manager);

    if (datos.visibleSiOperador && !datos.visibleSiCampo) {
      this.error(
        'UI-16',
        'visibleSiCampo es obligatorio cuando se define visibleSiOperador.',
      );
    }
  }

  private async validarFiltro(
    datos: Record<string, any>,
    manager: EntityManager,
    idActual?: string,
  ): Promise<void> {
    await this.exigirExistencia(
      manager,
      UiPantalla,
      datos.pantallaId,
      'UI-14',
      'La pantalla indicada no existe.',
    );

    await this.validarCuerpoDePantalla(
      datos.cuerpoId,
      datos.pantallaId,
      manager,
      'UI-17-B',
    );

    if (datos.fuenteTipo === 'CATALOGO' && !datos.fuenteRef) {
      this.error(
        'UI-17',
        'fuenteRef es obligatorio cuando fuenteTipo = CATALOGO.',
      );
    }

    if (!datos.dependerDeFiltroId) return;

    if (this.mismoId(datos.dependerDeFiltroId, idActual)) {
      this.error('UI-18', 'Un filtro no puede depender de sí mismo.');
    }

    const filtroRepo = manager.getRepository(UiFiltro);
    const dependencia = await filtroRepo.findOne({
      where: { id: String(datos.dependerDeFiltroId) },
    });

    if (!dependencia) {
      this.error('UI-19', 'El filtro del que depende no existe.');
    }

    if (dependencia.pantallaId !== datos.pantallaId) {
      this.error(
        'UI-20',
        'El filtro del que depende pertenece a otra pantalla.',
      );
    }

    // Prevención de ciclos: asciende por la cadena de dependencias.
    let actual: string | null = dependencia.dependerDeFiltroId ?? null;
    let profundidad = 0;

    while (actual && profundidad < 50) {
      if (this.mismoId(actual, idActual)) {
        this.error('UI-21', 'La dependencia entre filtros genera un ciclo.');
      }
      const ancestro: UiFiltro | null = await filtroRepo.findOne({
        where: { id: actual },
      });
      actual = ancestro?.dependerDeFiltroId ?? null;
      profundidad += 1;
    }
  }

  /** Si `cuerpoId` viene informado, el cuerpo debe existir y ser de la pantalla. */
  private async validarCuerpoDePantalla(
    cuerpoId: string | null | undefined,
    pantallaId: string | undefined,
    manager: EntityManager,
    codigoError: string,
  ): Promise<void> {
    if (!cuerpoId) return;

    const cuerpo = await manager
      .getRepository(UiCuerpo)
      .findOne({ where: { id: String(cuerpoId) } });

    if (!cuerpo) {
      this.error(codigoError, 'El cuerpo indicado no existe.');
    }

    if (pantallaId && cuerpo.pantallaId !== pantallaId) {
      this.error(codigoError, 'El cuerpo indicado pertenece a otra pantalla.');
    }
  }

  private async validarCuerpo(
    datos: Record<string, any>,
    manager: EntityManager,
  ): Promise<void> {
    await this.exigirExistencia(
      manager,
      UiPantalla,
      datos.pantallaId,
      'UI-14',
      'La pantalla indicada no existe.',
    );

    await this.validarPermiso(datos.permisoId, manager);
    this.validarJson(datos.paramsFijosJson, 'paramsFijosJson');

    if (datos.tipo === 'COMPONENTE' && !datos.componenteCodigo) {
      this.error(
        'UI-22',
        'componenteCodigo es obligatorio cuando el cuerpo es de tipo COMPONENTE.',
      );
    }

    if (datos.tipo === 'TABLA' && !datos.endpointDatos) {
      this.error(
        'UI-23',
        'endpointDatos es obligatorio cuando el cuerpo es de tipo TABLA.',
      );
    }
  }

  private async validarColumna(
    datos: Record<string, any>,
    manager: EntityManager,
    idActual?: string,
  ): Promise<void> {
    await this.exigirExistencia(
      manager,
      UiCuerpo,
      datos.cuerpoId,
      'UI-24',
      'El cuerpo indicado no existe.',
    );

    await this.validarPermiso(datos.permisoId, manager);

    if (datos.origen === 'CAMPO' && !datos.campoCodigo) {
      this.error(
        'UI-25',
        'campoCodigo es obligatorio cuando el origen de la columna es CAMPO.',
      );
    }

    if (datos.origen === 'LOOKUP' && !datos.lookupRef) {
      this.error(
        'UI-26',
        'lookupRef es obligatorio cuando el origen de la columna es LOOKUP.',
      );
    }

    void idActual;
  }

  private validarIconoEdicion(
    datos: Record<string, any>,
    idActual?: string,
  ): void {
    if (idActual && datos.nombre && !this.mismoId(datos.nombre, idActual)) {
      this.error(
        'UI-27',
        'El nombre del ícono no puede modificarse; cree uno nuevo y migre las referencias.',
      );
    }
  }

  /** Impide eliminar elementos con dependencias vivas. */
  private async validarEliminacion(
    recurso: RecursoUi,
    actual: UiRegistro,
    manager: EntityManager,
  ): Promise<void> {
    switch (recurso) {
      case 'pantallas': {
        const dependencias =
          (await manager.getRepository(UiBoton).count({
            where: { pantallaId: actual.id },
          })) +
          (await manager.getRepository(UiFiltro).count({
            where: { pantallaId: actual.id },
          })) +
          (await manager.getRepository(UiCuerpo).count({
            where: { pantallaId: actual.id },
          }));

        if (dependencias > 0) {
          this.error(
            'UI-28',
            `La pantalla tiene ${dependencias} elemento(s) dependiente(s); elimínelos primero.`,
          );
        }
        break;
      }
      case 'acciones': {
        const usos = await manager
          .getRepository(UiBoton)
          .count({ where: { accionId: actual.id } });

        if (usos > 0) {
          this.error(
            'UI-29',
            `La acción está referenciada por ${usos} botón(es).`,
          );
        }
        break;
      }
      case 'cuerpos': {
        const columnas = await manager
          .getRepository(UiTablaColumna)
          .count({ where: { cuerpoId: actual.id } });

        if (columnas > 0) {
          this.error(
            'UI-30',
            `El cuerpo tiene ${columnas} columna(s); elimínelas primero.`,
          );
        }
        break;
      }
      case 'iconos': {
        const enPantallas = await manager
          .getRepository(UiPantalla)
          .count({ where: { iconoOverride: actual.nombre } });
        const enBotones = await manager
          .getRepository(UiBoton)
          .count({ where: { icono: actual.nombre } });

        if (enPantallas + enBotones > 0) {
          this.error(
            'UI-31',
            'El ícono está en uso por la configuración UI y no puede eliminarse.',
          );
        }
        break;
      }
      default:
        break;
    }
  }

  private async validarIcono(
    nombre: string | null | undefined,
    manager: EntityManager,
  ): Promise<void> {
    if (!nombre) return;

    const icono = await manager
      .getRepository(UiIconoPermitido)
      .findOne({ where: { nombre, activo: true } });

    if (!icono) {
      this.error(
        'UI-32',
        `El ícono "${nombre}" no está permitido. Consulte GET /ui/admin/iconos.`,
      );
    }
  }

  private async validarPermiso(
    permisoId: string | null | undefined,
    manager: EntityManager,
  ): Promise<void> {
    if (!permisoId) return;

    const permiso = await manager
      .getRepository(Permiso)
      .findOne({ where: { id: permisoId } });

    if (!permiso) {
      this.error('UI-33', `El permiso ${permisoId} no existe.`);
    }
  }

  private async exigirExistencia(
    manager: EntityManager,
    entidad: any,
    id: string | null | undefined,
    codigo: string,
    mensaje: string,
  ): Promise<void> {
    if (!id) {
      this.error(codigo, mensaje);
    }

    const registro = await manager.getRepository(entidad).findOne({
      where: { id },
    });

    if (!registro) {
      this.error(codigo, mensaje);
    }
  }

  private validarJson(valor: string | null | undefined, campo: string): void {
    if (!valor) return;

    try {
      JSON.parse(valor);
    } catch {
      this.error('UI-34', `El campo ${campo} no contiene un JSON válido.`);
    }
  }

  /** Quita undefined (parciales) y convierte '' a null en campos opcionales. */
  private limpiarPayload(dto: Record<string, any>): Record<string, any> {
    return Object.fromEntries(
      Object.entries(dto).filter(([, valor]) => valor !== undefined),
    );
  }

  /**
   * Compara identificadores normalizando mayúsculas: la ruta puede traer el
   * UUID en mayúsculas mientras SQL Server/TypeORM lo devuelve en minúsculas.
   */
  private mismoId(a?: string | null, b?: string | null): boolean {
    return !!a && !!b && a.toLowerCase() === b.toLowerCase();
  }

  /**
   * Usuario de auditoría: el del request o, en el flujo 428, el solicitante
   * propagado por `AuthorizationExecutorService` en el contexto de ejecución.
   */
  private resolverUsuario(usuarioId?: string): string | null {
    return usuarioId ?? ExecutionContextCls.getStore()?.usuarioId ?? null;
  }

  private snapshot(registro: UiRegistro): UiRegistro {
    return JSON.parse(JSON.stringify(registro)) as UiRegistro;
  }

  private error(codigo: string, mensaje: string): never {
    throw new HttpException(
      {
        statusCode: HttpStatus.BAD_REQUEST,
        success: false,
        message: `(${codigo}) ${mensaje}`,
      },
      HttpStatus.BAD_REQUEST,
    );
  }

  private relanzar(error: unknown, codigo: string, mensaje: string): never {
    if (this.esErrorDuplicado(error)) {
      this.error(
        'UI-35',
        'Ya existe un registro con el mismo código o identificador único.',
      );
    }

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

  private esErrorDuplicado(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;

    const numero =
      (error as { number?: number }).number ??
      (error as { originalError?: { info?: { number?: number } } })
        .originalError?.info?.number ??
      (error as { driverError?: { number?: number } }).driverError?.number;

    return numero === 2601 || numero === 2627;
  }
}
