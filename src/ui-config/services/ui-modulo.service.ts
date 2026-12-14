import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  EntityManager,
  FindOptionsWhere,
  ObjectLiteral,
  Repository,
} from 'typeorm';
import { Acceso } from 'database/entities/acceso.entity';
import { Menu } from 'database/entities/menu.entity';
import { Permiso } from 'database/entities/permisos/permiso.entity';
import { UiAccion } from 'database/entities/ui/ui-accion.entity';
import { UiBoton } from 'database/entities/ui/ui-boton.entity';
import { UiCuerpo } from 'database/entities/ui/ui-cuerpo.entity';
import { UiFiltro } from 'database/entities/ui/ui-filtro.entity';
import { UiIconoPermitido } from 'database/entities/ui/ui-icono-permitido.entity';
import { UiPantalla } from 'database/entities/ui/ui-pantalla.entity';
import { UiTablaColumna } from 'database/entities/ui/ui-tabla-columna.entity';
import { BaseService } from 'src/common';
import { ExecutionContextCls } from 'src/common/validators/execution-context';
import { AuthorizationExecutorService } from 'src/auth/usuarios/authorization-executor.service';
import { validarMenu } from 'src/auth/menu/menu.validation';
import {
  GuardarModuloDto,
  ModuloAccionDto,
  ModuloBotonDto,
  ModuloColumnaDto,
  ModuloCuerpoDto,
  ModuloFiltroDto,
} from '../dto';
import { UiBitacoraService } from './ui-bitacora.service';

const RUTA = 'ui/admin/modulos';

interface ResultadoModulo {
  data: {
    menu: Menu | null;
    pantalla: UiPantalla;
    acciones: Array<UiAccion & { clave?: string }>;
    botones: Array<UiBoton & { clave?: string }>;
    filtros: Array<UiFiltro & { clave?: string }>;
    cuerpos: Array<UiCuerpo & { clave?: string; columnas: UiTablaColumna[] }>;
  };
  version: number;
}

/**
 * Guardado transaccional de un módulo completo.
 *
 * Crea o reemplaza, en una sola transacción, el menú, la pantalla, sus
 * acciones, botones, filtros, cuerpos y columnas. Las referencias internas
 * viajan como `clave` (id del borrador del asistente) y se resuelven aquí,
 * nunca como UUID de entidades que aún no existen.
 */
@Injectable()
export class UiModuloService extends BaseService {
  protected readonly logger = new Logger(UiModuloService.name);

  constructor(
    @Inject('MENU_REPOSITORY')
    private readonly menuRepository: Repository<Menu>,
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
    private readonly executor: AuthorizationExecutorService,
    private readonly bitacoraService: UiBitacoraService,
  ) {
    super();
  }

  // ─── POST /ui/admin/modulos ──────────────────────────────────────────────

  async crear(dto: GuardarModuloDto, usuarioId?: string) {
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      this.validarEstructura(dto, true);

      // PUNTO DE CONTROL: validaciones locales completadas, antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const resultado = await this.pantallaRepository.manager.transaction(
        async (manager) => this.guardarNuevo(manager, dto, solicitante),
      );

      return this.customSuccessResponse(
        resultado.data,
        { configVersion: resultado.version },
        HttpStatus.CREATED,
        'Módulo creado correctamente',
        RUTA,
      );
    } catch (error) {
      this.relanzar(error, 'UI-40', 'Error creando el módulo dinámico');
    }
  }

  // ─── PUT /ui/admin/modulos/:pantallaId ───────────────────────────────────

  async actualizar(
    pantallaId: string,
    dto: GuardarModuloDto,
    usuarioId?: string,
  ) {
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      this.validarEstructura(dto, false);

      await this.executor.verificarPuntoDeAutorizacion();

      const resultado = await this.pantallaRepository.manager.transaction(
        async (manager) =>
          this.guardarExistente(manager, pantallaId, dto, solicitante),
      );

      return this.customSuccessResponse(
        resultado.data,
        { configVersion: resultado.version },
        HttpStatus.OK,
        'Módulo actualizado correctamente',
        `${RUTA}/${pantallaId}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-41', 'Error actualizando el módulo dinámico');
    }
  }

  // ─── DELETE /ui/admin/modulos/:pantallaId ────────────────────────────────

  async eliminar(pantallaId: string, usuarioId?: string, eliminarMenu = false) {
    const solicitante = this.resolverUsuario(usuarioId);

    try {
      await this.executor.verificarPuntoDeAutorizacion();

      const resultado = await this.pantallaRepository.manager.transaction(
        async (manager) => {
          const pantalla = await this.obtenerPantalla(
            manager,
            pantallaId,
            true,
          );

          const cuerpos = await manager.getRepository(UiCuerpo).find({
            where: { pantallaId },
          });

          for (const cuerpo of cuerpos) {
            await this.softDeleteHijosDeCuerpo(manager, cuerpo.id);
          }

          await this.softDeleteFilas(
            manager.getRepository(UiFiltro),
            { pantallaId },
            (actual) => ({ ...actual, dependerDeFiltroId: null }),
          );

          await this.softDeleteFilas(manager.getRepository(UiBoton), {
            pantallaId,
          });

          await this.softDeleteFilas(manager.getRepository(UiCuerpo), {
            pantallaId,
          });

          const anterior = this.snapshot(pantalla);
          pantalla.activo = false;
          pantalla.version = (pantalla.version ?? 1) + 1;
          await manager.getRepository(UiPantalla).save(pantalla);
          await manager.getRepository(UiPantalla).softDelete(pantalla.id);

          if (eliminarMenu && pantalla.menuId) {
            await this.eliminarMenuSiEsPosible(manager, pantalla.menuId);
          }

          const version = await this.bitacoraService.registrarCambio(manager, {
            entidad: 'MODULO',
            registroId: pantalla.id,
            accion: 'SOFT_DELETE',
            versionAnterior: anterior,
            versionNueva: {
              pantalla: { id: pantalla.id, codigo: pantalla.codigo },
              menuId: pantalla.menuId ?? null,
              eliminarMenu,
            },
            usuarioId: solicitante,
          });

          return { data: anterior, version };
        },
      );

      return this.customSuccessResponse(
        resultado.data,
        { configVersion: resultado.version },
        HttpStatus.OK,
        'Módulo eliminado correctamente',
        `${RUTA}/${pantallaId}`,
      );
    } catch (error) {
      this.relanzar(error, 'UI-42', 'Error eliminando el módulo dinámico');
    }
  }

  // ─── Creación ────────────────────────────────────────────────────────────

  private async guardarNuevo(
    manager: EntityManager,
    dto: GuardarModuloDto,
    usuarioId: string | null,
  ): Promise<ResultadoModulo> {
    const pantallaRepo = manager.getRepository(UiPantalla);
    const menuRepo = manager.getRepository(Menu);

    // 1) Menú
    let menu: Menu | null = null;

    if (dto.menu) {
      const datos = await validarMenu(manager, {
        ...dto.menu,
        color: dto.menu.color ?? 'black',
        activo: dto.menu.activo ?? true,
      });
      menu = await menuRepo.save(menuRepo.create({ ...dto.menu, ...datos }));
    } else if (dto.menuId) {
      menu = await menuRepo.findOne({ where: { id: dto.menuId } });

      if (!menu) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_012_MENU_REQUERIDO',
          'El menú indicado no existe.',
        );
      }
    } else {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_012_MENU_REQUERIDO',
        'Debe enviar `menu` o `menuId` para crear el módulo.',
      );
    }

    // 2) Pantalla
    const existenteCodigo = await pantallaRepo.findOne({
      where: { codigo: dto.pantalla.codigo },
    });

    if (existenteCodigo) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_010_PANTALLA_CODIGO_DUPLICADO',
        `Ya existe una pantalla con el código ${dto.pantalla.codigo}.`,
      );
    }

    const existenteMenu = await pantallaRepo.findOne({
      where: { menuId: menu.id },
    });

    if (existenteMenu) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_011_MENU_YA_ASOCIADO',
        'El menú seleccionado ya tiene una pantalla asociada (relación 1:1).',
      );
    }

    await this.validarPantalla(dto, manager);

    const pantalla = await pantallaRepo.save(
      pantallaRepo.create({
        ...dto.pantalla,
        menuId: menu.id,
        tipo: dto.pantalla.tipo ?? 'GENERICA',
        layout: dto.pantalla.layout ?? 'CRUD_ESTANDAR',
        componenteCodigo:
          dto.pantalla.tipo === 'ESPECIAL'
            ? (dto.pantalla.componenteCodigo ?? null)
            : null,
        version: 1,
      }),
    );

    // 3) Acciones
    const { acciones, accionPorClave } = await this.crearAcciones(
      manager,
      dto.acciones ?? [],
    );

    // 4) Botones
    const botones = await this.crearBotones(
      manager,
      pantalla.id,
      dto.botones ?? [],
      accionPorClave,
    );

    // 5) Filtros
    const filtros = await this.crearFiltros(
      manager,
      pantalla.id,
      dto.filtros ?? [],
    );

    // 6) Cuerpos y columnas
    const cuerpos = await this.crearCuerpos(
      manager,
      pantalla.id,
      dto.cuerpos ?? [],
    );

    await this.normalizarPredeterminado(manager, pantalla.id);

    const version = await this.bitacoraService.registrarCambio(manager, {
      entidad: 'MODULO',
      registroId: pantalla.id,
      accion: 'INSERT',
      versionNueva: { menu, pantalla, botones, filtros, cuerpos },
      usuarioId,
    });

    return {
      data: { menu, pantalla, acciones, botones, filtros, cuerpos },
      version,
    };
  }

  // ─── Actualización (reemplazo total de hijos) ────────────────────────────

  private async guardarExistente(
    manager: EntityManager,
    pantallaId: string,
    dto: GuardarModuloDto,
    usuarioId: string | null,
  ): Promise<ResultadoModulo> {
    const pantallaRepo = manager.getRepository(UiPantalla);
    const menuRepo = manager.getRepository(Menu);

    const pantalla = await this.obtenerPantalla(manager, pantallaId, true);

    if (dto.version !== undefined && dto.version !== pantalla.version) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_029_VERSION_DESACTUALIZADA',
        'La pantalla cambió desde que abrió el editor. Recargue antes de guardar.',
      );
    }

    const anterior = this.snapshot(pantalla);
    let menu: Menu | null = pantalla.menuId
      ? await menuRepo.findOne({ where: { id: pantalla.menuId } })
      : null;

    // Menú: actualizar el existente o crear uno nuevo para la pantalla.
    if (dto.menu) {
      const datos = await validarMenu(
        manager,
        {
          ...dto.menu,
          color: dto.menu.color ?? menu?.color ?? 'black',
          activo: dto.menu.activo ?? menu?.activo ?? true,
          parentMenuId:
            dto.menu.parentMenuId !== undefined
              ? dto.menu.parentMenuId
              : (menu?.parentMenuId ?? null),
          orden: dto.menu.orden ?? menu?.orden ?? 0,
        },
        menu?.id,
      );

      if (menu) {
        Object.assign(menu, this.sinUndefined({ ...dto.menu, ...datos }));
        menu = await menuRepo.save(menu);
      } else {
        menu = await menuRepo.save(menuRepo.create({ ...dto.menu, ...datos }));
        pantalla.menuId = menu.id;
      }
    } else if (dto.menuId && dto.menuId !== pantalla.menuId) {
      const nuevoMenu = await menuRepo.findOne({ where: { id: dto.menuId } });

      if (!nuevoMenu) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_012_MENU_REQUERIDO',
          'El menú indicado no existe.',
        );
      }

      const ocupada = await pantallaRepo.findOne({
        where: { menuId: dto.menuId },
      });

      if (ocupada && ocupada.id !== pantalla.id) {
        this.error(
          HttpStatus.CONFLICT,
          'UI_011_MENU_YA_ASOCIADO',
          'El menú seleccionado ya tiene una pantalla asociada.',
        );
      }

      pantalla.menuId = nuevoMenu.id;
      menu = nuevoMenu;
    }

    // Pantalla
    const codigoOcupado = await pantallaRepo.findOne({
      where: { codigo: dto.pantalla.codigo },
    });

    if (codigoOcupado && codigoOcupado.id !== pantalla.id) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_010_PANTALLA_CODIGO_DUPLICADO',
        `Ya existe una pantalla con el código ${dto.pantalla.codigo}.`,
      );
    }

    await this.validarPantalla(dto, manager);

    Object.assign(
      pantalla,
      this.sinUndefined({
        ...dto.pantalla,
        tipo: dto.pantalla.tipo ?? pantalla.tipo,
        layout: dto.pantalla.layout ?? pantalla.layout,
        componenteCodigo:
          (dto.pantalla.tipo ?? pantalla.tipo) === 'ESPECIAL'
            ? (dto.pantalla.componenteCodigo ??
              pantalla.componenteCodigo ??
              null)
            : null,
        version: (pantalla.version ?? 1) + 1,
      }),
    );

    pantalla.menuId = pantalla.menuId ?? null;
    await pantallaRepo.save(pantalla);

    // Acciones (se actualizan/crean; nunca se borran: pueden ser compartidas)
    const { acciones, accionPorClave } = await this.upsertAcciones(
      manager,
      dto.acciones ?? [],
    );

    // Botones: reemplazo total
    const botones = await this.reemplazarBotones(
      manager,
      pantalla.id,
      dto.botones ?? [],
      accionPorClave,
    );

    // Filtros: reemplazo total en dos pasadas
    const filtros = await this.reemplazarFiltros(
      manager,
      pantalla.id,
      dto.filtros ?? [],
    );

    // Cuerpos y columnas: reemplazo total
    const cuerpos = await this.reemplazarCuerpos(
      manager,
      pantalla.id,
      dto.cuerpos ?? [],
    );

    await this.normalizarPredeterminado(manager, pantalla.id);

    const version = await this.bitacoraService.registrarCambio(manager, {
      entidad: 'MODULO',
      registroId: pantalla.id,
      accion: 'UPDATE',
      versionAnterior: anterior,
      versionNueva: { pantalla, menu, botones, filtros, cuerpos },
      usuarioId,
    });

    return {
      data: {
        menu,
        pantalla,
        acciones,
        botones,
        filtros,
        cuerpos,
      },
      version,
    };
  }

  // ─── Acciones ────────────────────────────────────────────────────────────

  private async crearAcciones(
    manager: EntityManager,
    acciones: ModuloAccionDto[],
  ): Promise<{
    acciones: Array<UiAccion & { clave?: string }>;
    accionPorClave: Map<string, string>;
  }> {
    const repo = manager.getRepository(UiAccion);
    const guardadas: Array<UiAccion & { clave?: string }> = [];
    const accionPorClave = new Map<string, string>();

    for (const accion of acciones) {
      const { clave, id, ...resto } = accion;
      const existente = await repo.findOne({ where: { codigo: resto.codigo } });

      // Una acción existente se reutiliza por código: el módulo la referencia
      // sin sobrescribir su metadata (puede estar compartida).
      if (existente) {
        accionPorClave.set(this.clave(clave ?? resto.codigo), existente.id);
        guardadas.push({ ...existente, clave });
        void id;
        continue;
      }

      this.validarAccion(resto);

      const saved = await repo.save(repo.create(resto));
      const claveNormalizada = this.clave(clave ?? resto.codigo);

      accionPorClave.set(claveNormalizada, saved.id);

      guardadas.push({ ...saved, clave });
      void id;
    }

    return { acciones: guardadas, accionPorClave };
  }

  private async upsertAcciones(
    manager: EntityManager,
    acciones: ModuloAccionDto[],
  ): Promise<{
    acciones: Array<UiAccion & { clave?: string }>;
    accionPorClave: Map<string, string>;
  }> {
    const repo = manager.getRepository(UiAccion);
    const guardadas: Array<UiAccion & { clave?: string }> = [];
    const accionPorClave = new Map<string, string>();

    for (const accion of acciones) {
      const { clave, id, ...resto } = accion;
      let saved: UiAccion | null = null;

      if (id) {
        saved = await repo.findOne({ where: { id } });

        if (!saved) {
          this.error(
            HttpStatus.BAD_REQUEST,
            'UI_022_ACCION_CLAVE_NO_ENCONTRADA',
            `La acción ${id} no existe.`,
          );
        }

        this.validarAccion(resto);
        Object.assign(saved, this.sinUndefined(resto));
        saved = await repo.save(saved);
      } else {
        const existente = await repo.findOne({
          where: { codigo: resto.codigo },
        });

        this.validarAccion(resto);

        if (existente) {
          Object.assign(existente, this.sinUndefined(resto));
          saved = await repo.save(existente);
        } else {
          saved = await repo.save(repo.create(resto));
        }
      }

      accionPorClave.set(this.clave(clave ?? resto.codigo), saved.id);
      guardadas.push({ ...saved, clave });
    }

    return { acciones: guardadas, accionPorClave };
  }

  private validarAccion(accion: Record<string, any>): void {
    this.validarJson(accion.parametrosJson);

    if (
      accion.ejecucion === 'SERVIDOR' &&
      (!accion.endpoint || !accion.metodoHttp)
    ) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_022_ACCION_CLAVE_NO_ENCONTRADA',
        'Las acciones con ejecucion = SERVIDOR requieren endpoint y metodoHttp.',
      );
    }
  }

  // ─── Botones ─────────────────────────────────────────────────────────────

  private async crearBotones(
    manager: EntityManager,
    pantallaId: string,
    botones: ModuloBotonDto[],
    accionPorClave: Map<string, string>,
  ): Promise<Array<UiBoton & { clave?: string }>> {
    const repo = manager.getRepository(UiBoton);
    const guardados: Array<UiBoton & { clave?: string }> = [];

    for (const boton of botones) {
      const { clave, id, accionClave, ...resto } = boton;
      const accionId = await this.resolverAccionId(
        manager,
        accionClave,
        resto.accionId,
        accionPorClave,
      );

      await this.validarBotonCampos(manager, resto);

      const saved = await repo.save(
        repo.create({
          ...resto,
          pantallaId,
          accionId,
          variante: resto.variante ?? 'PRIMARY',
          orden: resto.orden ?? 0,
          visible: resto.visible ?? true,
          activo: resto.activo ?? true,
        }),
      );

      guardados.push({ ...saved, clave });
      void id;
    }

    return guardados;
  }

  private async reemplazarBotones(
    manager: EntityManager,
    pantallaId: string,
    botones: ModuloBotonDto[],
    accionPorClave: Map<string, string>,
  ): Promise<Array<UiBoton & { clave?: string }>> {
    const repo = manager.getRepository(UiBoton);
    const existentes = await repo.find({ where: { pantallaId } });

    // Emparejar por id o, si el borrador aún no tiene id, por código.
    const porId = new Map(existentes.map((item) => [item.id, item]));
    const porCodigo = new Map(existentes.map((item) => [item.codigo, item]));
    const emparejados = new Map<ModuloBotonDto, UiBoton>();

    for (const boton of botones) {
      const actual = boton.id
        ? porId.get(boton.id)
        : porCodigo.get(boton.codigo);

      if (boton.id && !actual) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `El botón ${boton.id} no pertenece a esta pantalla.`,
        );
      }

      if (actual) emparejados.set(boton, actual);
    }

    const idsConservados = new Set(
      [...emparejados.values()].map((item) => item.id),
    );

    for (const existente of existentes) {
      if (!idsConservados.has(existente.id)) {
        await repo.update(existente.id, { activo: false });
        await repo.softDelete(existente.id);
      }
    }

    const guardados: Array<UiBoton & { clave?: string }> = [];

    for (const [boton, actual] of emparejados) {
      const { clave, accionClave, id, ...resto } = boton;
      const accionId = await this.resolverAccionId(
        manager,
        accionClave,
        resto.accionId,
        accionPorClave,
      );

      await this.validarBotonCampos(manager, resto);

      Object.assign(actual, this.sinUndefined(resto), {
        accionId,
        pantallaId,
      });
      const saved = await repo.save(actual);
      guardados.push({ ...saved, clave });
      void id;
    }

    for (const boton of botones) {
      if (emparejados.has(boton)) continue;

      const { clave, accionClave, ...resto } = boton;
      const accionId = await this.resolverAccionId(
        manager,
        accionClave,
        resto.accionId,
        accionPorClave,
      );

      await this.validarBotonCampos(manager, resto);

      const saved = await repo.save(
        repo.create({
          ...resto,
          pantallaId,
          accionId,
          variante: resto.variante ?? 'PRIMARY',
          orden: resto.orden ?? 0,
          visible: resto.visible ?? true,
          activo: resto.activo ?? true,
        }),
      );

      guardados.push({ ...saved, clave });
    }

    return guardados;
  }

  private async resolverAccionId(
    manager: EntityManager,
    accionClave: string | undefined,
    accionId: string | undefined,
    accionPorClave: Map<string, string>,
  ): Promise<string> {
    if (accionClave) {
      const resuelta = accionPorClave.get(this.clave(accionClave));

      if (resuelta) return resuelta;
    }

    const candidata =
      accionId ??
      (accionClave
        ? await this.buscarAccionPorCodigo(manager, accionClave)
        : null);

    if (candidata) {
      const existe = await manager
        .getRepository(UiAccion)
        .findOne({ where: { id: candidata } });

      if (existe) return existe.id;
    }

    this.error(
      HttpStatus.BAD_REQUEST,
      'UI_022_ACCION_CLAVE_NO_ENCONTRADA',
      `La acción "${accionClave ?? accionId ?? ''}" no existe en el payload ni en el catálogo.`,
    );
  }

  private async buscarAccionPorCodigo(
    manager: EntityManager,
    codigo: string,
  ): Promise<string | null> {
    const accion = await manager
      .getRepository(UiAccion)
      .findOne({ where: { codigo: codigo.toUpperCase() } });

    return accion?.id ?? null;
  }

  private async validarBotonCampos(
    manager: EntityManager,
    boton: Record<string, any>,
  ): Promise<void> {
    await this.validarPermiso(manager, boton.permisoId);
    await this.validarIcono(manager, boton.icono);

    if (boton.visibleSiOperador && !boton.visibleSiCampo) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'visibleSiCampo es obligatorio cuando se define visibleSiOperador.',
      );
    }
  }

  // ─── Filtros ─────────────────────────────────────────────────────────────

  private async crearFiltros(
    manager: EntityManager,
    pantallaId: string,
    filtros: ModuloFiltroDto[],
  ): Promise<Array<UiFiltro & { clave?: string }>> {
    const repo = manager.getRepository(UiFiltro);
    const guardados: Array<UiFiltro & { clave?: string }> = [];
    const idsPorClave = new Map<string, string>();

    for (const filtro of filtros) {
      const { clave, id, dependerDeClave, dependerDeFiltroId, ...resto } =
        filtro;
      this.validarFiltro(resto);

      const saved = await repo.save(
        repo.create({
          ...resto,
          pantallaId,
          dependerDeFiltroId: null,
          operador: resto.operador ?? 'EQ',
          orden: resto.orden ?? 0,
          limpiarSiNoCoincide: resto.limpiarSiNoCoincide ?? true,
          visible: resto.visible ?? true,
          activo: resto.activo ?? true,
        }),
      );

      idsPorClave.set(this.clave(clave ?? resto.codigo), saved.id);
      guardados.push({ ...saved, clave });
      void id;
      void dependerDeClave;
      void dependerDeFiltroId;
    }

    // Segunda pasada: dependencias.
    for (let i = 0; i < filtros.length; i += 1) {
      const filtro = filtros[i];
      const dependencia =
        (filtro.dependerDeClave
          ? idsPorClave.get(this.clave(filtro.dependerDeClave))
          : null) ??
        filtro.dependerDeFiltroId ??
        null;

      if (!dependencia) continue;

      await this.validarDependenciaFiltro(
        manager,
        pantallaId,
        guardados[i].id,
        dependencia,
        idsPorClave,
      );

      guardados[i].dependerDeFiltroId = dependencia;
      await repo.update(guardados[i].id, { dependerDeFiltroId: dependencia });
    }

    return guardados;
  }

  private async reemplazarFiltros(
    manager: EntityManager,
    pantallaId: string,
    filtros: ModuloFiltroDto[],
  ): Promise<Array<UiFiltro & { clave?: string }>> {
    const repo = manager.getRepository(UiFiltro);
    const existentes = await repo.find({ where: { pantallaId } });

    // Liberar FK de dependencias antes de eliminar/actualizar.
    for (const existente of existentes) {
      if (existente.dependerDeFiltroId) {
        await repo.update(existente.id, { dependerDeFiltroId: null });
      }
    }

    const porId = new Map(existentes.map((item) => [item.id, item]));
    const porCodigo = new Map(existentes.map((item) => [item.codigo, item]));
    const emparejados = new Map<ModuloFiltroDto, UiFiltro>();

    for (const filtro of filtros) {
      const actual = filtro.id
        ? porId.get(filtro.id)
        : porCodigo.get(filtro.codigo);

      if (filtro.id && !actual) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `El filtro ${filtro.id} no pertenece a esta pantalla.`,
        );
      }

      if (actual) emparejados.set(filtro, actual);
    }

    const idsConservados = new Set(
      [...emparejados.values()].map((item) => item.id),
    );

    for (const existente of existentes) {
      if (!idsConservados.has(existente.id)) {
        await repo.update(existente.id, { activo: false });
        await repo.softDelete(existente.id);
      }
    }

    const guardados: Array<UiFiltro & { clave?: string }> = [];
    const idsPorClave = new Map<string, string>();

    for (const filtro of filtros) {
      const { clave, dependerDeClave, dependerDeFiltroId, ...resto } = filtro;
      this.validarFiltro(resto);

      const actual = emparejados.get(filtro);
      let saved: UiFiltro;

      if (actual) {
        Object.assign(actual, this.sinUndefined(resto), {
          pantallaId,
          dependerDeFiltroId: null,
        });
        saved = await repo.save(actual);
      } else {
        saved = await repo.save(
          repo.create({
            ...resto,
            pantallaId,
            dependerDeFiltroId: null,
            operador: resto.operador ?? 'EQ',
            orden: resto.orden ?? 0,
            limpiarSiNoCoincide: resto.limpiarSiNoCoincide ?? true,
            visible: resto.visible ?? true,
            activo: resto.activo ?? true,
          }),
        );
      }

      guardados.push({ ...saved, clave });
      idsPorClave.set(this.clave(clave ?? resto.codigo), saved.id);

      void dependerDeClave;
      void dependerDeFiltroId;
    }

    for (let i = 0; i < filtros.length; i += 1) {
      const filtro = filtros[i];
      const dependencia =
        (filtro.dependerDeClave
          ? idsPorClave.get(this.clave(filtro.dependerDeClave))
          : null) ??
        filtro.dependerDeFiltroId ??
        null;

      if (!dependencia) continue;

      await this.validarDependenciaFiltro(
        manager,
        pantallaId,
        guardados[i].id,
        dependencia,
        idsPorClave,
      );

      guardados[i].dependerDeFiltroId = dependencia;
      await repo.update(guardados[i].id, { dependerDeFiltroId: dependencia });
    }

    return guardados;
  }

  private validarFiltro(filtro: Record<string, any>): void {
    if (filtro.fuenteTipo === 'CATALOGO' && !filtro.fuenteRef) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_017_FILTRO_INCOHERENTE',
        'fuenteRef es obligatorio cuando fuenteTipo = CATALOGO.',
      );
    }

    if (
      (filtro.fuenteTipo === 'ENDPOINT' ||
        filtro.fuenteTipo === 'DEPENDIENTE') &&
      !filtro.fuenteRef
    ) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_017_FILTRO_INCOHERENTE',
        'fuenteRef es obligatorio cuando fuenteTipo = ENDPOINT o DEPENDIENTE.',
      );
    }
  }

  private async validarDependenciaFiltro(
    manager: EntityManager,
    pantallaId: string,
    filtroId: string,
    dependenciaId: string,
    idsPorClave: Map<string, string>,
  ): Promise<void> {
    if (filtroId === dependenciaId) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_023_FILTRO_DEPENDENCIA_INVALIDA',
        'Un filtro no puede depender de sí mismo.',
      );
    }

    const dependencia = await manager
      .getRepository(UiFiltro)
      .findOne({ where: { id: dependenciaId } });

    if (!dependencia) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_023_FILTRO_DEPENDENCIA_INVALIDA',
        'El filtro del que depende no existe.',
      );
    }

    if (dependencia.pantallaId !== pantallaId) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_023_FILTRO_DEPENDENCIA_INVALIDA',
        'El filtro del que depende pertenece a otra pantalla.',
      );
    }

    // Ciclos: ascender por la cadena de dependencias.
    let actual: string | null = dependencia.dependerDeFiltroId ?? null;
    let saltos = 0;

    while (actual && saltos < 50) {
      if (actual === filtroId) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_023_FILTRO_DEPENDENCIA_INVALIDA',
          'La dependencia entre filtros genera un ciclo.',
        );
      }

      const ancestro: UiFiltro | null = await manager
        .getRepository(UiFiltro)
        .findOne({ where: { id: actual } });

      actual = ancestro?.dependerDeFiltroId ?? null;
      saltos += 1;
    }

    void idsPorClave;
  }

  // ─── Cuerpos y columnas ──────────────────────────────────────────────────

  private async crearCuerpos(
    manager: EntityManager,
    pantallaId: string,
    cuerpos: ModuloCuerpoDto[],
  ): Promise<Array<UiCuerpo & { clave?: string; columnas: UiTablaColumna[] }>> {
    const resultado: Array<
      UiCuerpo & { clave?: string; columnas: UiTablaColumna[] }
    > = [];

    for (const cuerpo of cuerpos) {
      const { clave, id, columnas, ...resto } = cuerpo;
      this.validarCuerpo(resto);

      const saved = await manager.getRepository(UiCuerpo).save(
        manager.getRepository(UiCuerpo).create({
          ...resto,
          pantallaId,
          paginado: resto.paginado ?? true,
          orden: resto.orden ?? 0,
          esPredeterminado: resto.esPredeterminado ?? false,
          visible: resto.visible ?? true,
          activo: resto.activo ?? true,
        }),
      );

      const columnasGuardadas = await this.upsertColumnas(
        manager,
        saved.id,
        columnas ?? [],
        [],
      );

      resultado.push({
        ...saved,
        clave,
        columnas: columnasGuardadas,
      });
      void id;
    }

    return resultado;
  }

  private async reemplazarCuerpos(
    manager: EntityManager,
    pantallaId: string,
    cuerpos: ModuloCuerpoDto[],
  ): Promise<Array<UiCuerpo & { clave?: string; columnas: UiTablaColumna[] }>> {
    const cuerpoRepo = manager.getRepository(UiCuerpo);
    const existentes = await cuerpoRepo.find({ where: { pantallaId } });
    const porId = new Map(existentes.map((item) => [item.id, item]));
    const porCodigo = new Map(existentes.map((item) => [item.codigo, item]));
    const emparejados = new Map<ModuloCuerpoDto, UiCuerpo>();

    for (const cuerpo of cuerpos) {
      const actual = cuerpo.id
        ? porId.get(cuerpo.id)
        : porCodigo.get(cuerpo.codigo);

      if (cuerpo.id && !actual) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `El cuerpo ${cuerpo.id} no pertenece a esta pantalla.`,
        );
      }

      if (actual) emparejados.set(cuerpo, actual);
    }

    const idsConservados = new Set(
      [...emparejados.values()].map((item) => item.id),
    );

    for (const existente of existentes) {
      if (!idsConservados.has(existente.id)) {
        await this.softDeleteHijosDeCuerpo(manager, existente.id);
        await cuerpoRepo.update(existente.id, { activo: false });
        await cuerpoRepo.softDelete(existente.id);
      }
    }

    const resultado: Array<
      UiCuerpo & { clave?: string; columnas: UiTablaColumna[] }
    > = [];

    for (const cuerpo of cuerpos) {
      const { clave, columnas, ...resto } = cuerpo;
      this.validarCuerpo(resto);

      const actual = emparejados.get(cuerpo);
      let saved: UiCuerpo;

      if (actual) {
        Object.assign(actual, this.sinUndefined(resto), { pantallaId });
        saved = await cuerpoRepo.save(actual);
      } else {
        saved = await cuerpoRepo.save(
          cuerpoRepo.create({
            ...resto,
            pantallaId,
            paginado: resto.paginado ?? true,
            orden: resto.orden ?? 0,
            esPredeterminado: resto.esPredeterminado ?? false,
            visible: resto.visible ?? true,
            activo: resto.activo ?? true,
          }),
        );
      }

      const columnasActuales = await manager
        .getRepository(UiTablaColumna)
        .find({ where: { cuerpoId: saved.id } });

      const columnasGuardadas = await this.upsertColumnas(
        manager,
        saved.id,
        columnas ?? [],
        columnasActuales,
      );

      resultado.push({ ...saved, clave, columnas: columnasGuardadas });
    }

    return resultado;
  }

  private async upsertColumnas(
    manager: EntityManager,
    cuerpoId: string,
    columnas: ModuloColumnaDto[],
    existentes: UiTablaColumna[],
  ): Promise<UiTablaColumna[]> {
    const repo = manager.getRepository(UiTablaColumna);
    const porId = new Map(existentes.map((item) => [item.id, item]));
    const porCodigo = new Map(existentes.map((item) => [item.codigo, item]));
    const emparejadas = new Map<ModuloColumnaDto, UiTablaColumna>();

    for (const columna of columnas) {
      const actual = columna.id
        ? porId.get(columna.id)
        : porCodigo.get(columna.codigo);

      if (columna.id && !actual) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `La columna ${columna.id} no pertenece a este cuerpo.`,
        );
      }

      if (actual) emparejadas.set(columna, actual);
    }

    const idsConservados = new Set(
      [...emparejadas.values()].map((item) => item.id),
    );

    for (const existente of existentes) {
      if (!idsConservados.has(existente.id)) {
        await repo.update(existente.id, { activo: false });
        await repo.softDelete(existente.id);
      }
    }

    const guardadas: UiTablaColumna[] = [];

    for (const columna of columnas) {
      const { clave, ...resto } = columna;
      await this.validarColumna(manager, resto);

      const actual = emparejadas.get(columna);

      if (actual) {
        Object.assign(actual, this.sinUndefined(resto), { cuerpoId });
        guardadas.push(await repo.save(actual));
      } else {
        guardadas.push(
          await repo.save(
            repo.create({
              ...resto,
              cuerpoId,
              tipoDato: resto.tipoDato ?? 'TEXTO',
              alineacion: resto.alineacion ?? 'IZQ',
              orden: resto.orden ?? 0,
              visible: resto.visible ?? true,
              activo: resto.activo ?? true,
            }),
          ),
        );
      }

      void clave;
    }

    return guardadas;
  }

  private validarCuerpo(cuerpo: Record<string, any>): void {
    this.validarJson(cuerpo.paramsFijosJson);

    if (cuerpo.tipo === 'COMPONENTE' && !cuerpo.componenteCodigo) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'componenteCodigo es obligatorio cuando el cuerpo es de tipo COMPONENTE.',
      );
    }

    if (cuerpo.tipo === 'TABLA' && !cuerpo.endpointDatos) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'endpointDatos es obligatorio cuando el cuerpo es de tipo TABLA.',
      );
    }
  }

  private async validarColumna(
    manager: EntityManager,
    columna: Record<string, any>,
  ): Promise<void> {
    await this.validarPermiso(manager, columna.permisoId);

    if (columna.origen === 'CAMPO' && !columna.campoCodigo) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'campoCodigo es obligatorio cuando el origen de la columna es CAMPO.',
      );
    }

    if (columna.origen === 'LOOKUP' && !columna.lookupRef) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'lookupRef es obligatorio cuando el origen de la columna es LOOKUP.',
      );
    }
  }

  private async softDeleteHijosDeCuerpo(
    manager: EntityManager,
    cuerpoId: string,
  ): Promise<void> {
    const repo = manager.getRepository(UiTablaColumna);
    const columnas = await repo.find({ where: { cuerpoId } });

    for (const columna of columnas) {
      await repo.update(columna.id, { activo: false });
      await repo.softDelete(columna.id);
    }
  }

  // ─── Reglas transversales ────────────────────────────────────────────────

  private validarEstructura(dto: GuardarModuloDto, esCreacion: boolean): void {
    if (esCreacion && !dto.menu && !dto.menuId) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_012_MENU_REQUERIDO',
        'Debe enviar `menu` o `menuId` para crear el módulo.',
      );
    }

    this.validarClavesUnicas(dto.acciones ?? [], 'acciones');
    this.validarClavesUnicas(dto.botones ?? [], 'botones');
    this.validarClavesUnicas(dto.filtros ?? [], 'filtros');
    this.validarClavesUnicas(dto.cuerpos ?? [], 'cuerpos');

    this.validarCodigosUnicos(
      (dto.acciones ?? []).map((accion) => accion.codigo),
      'acciones',
    );
    this.validarCodigosUnicos(
      (dto.botones ?? []).map((boton) => boton.codigo),
      'botones',
    );
    this.validarCodigosUnicos(
      (dto.filtros ?? []).map((filtro) => filtro.codigo),
      'filtros',
    );
    this.validarCodigosUnicos(
      (dto.cuerpos ?? []).map((cuerpo) => cuerpo.codigo),
      'cuerpos',
    );

    for (const cuerpo of dto.cuerpos ?? []) {
      this.validarCodigosUnicos(
        (cuerpo.columnas ?? []).map((columna) => columna.codigo),
        `columnas de ${cuerpo.codigo}`,
      );
      this.validarClavesUnicas(
        cuerpo.columnas ?? [],
        `columnas de ${cuerpo.codigo}`,
      );
    }

    for (const boton of dto.botones ?? []) {
      if (!boton.accionClave && !boton.accionId) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_022_ACCION_CLAVE_NO_ENCONTRADA',
          `El botón ${boton.codigo} debe indicar accionClave o accionId.`,
        );
      }
    }

    const clavesFiltros = new Set(
      (dto.filtros ?? []).map((filtro) =>
        this.clave(filtro.clave ?? filtro.codigo),
      ),
    );

    for (const filtro of dto.filtros ?? []) {
      if (
        filtro.dependerDeClave &&
        !clavesFiltros.has(this.clave(filtro.dependerDeClave))
      ) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_023_FILTRO_DEPENDENCIA_INVALIDA',
          `El filtro ${filtro.codigo} depende de una clave inexistente: ${filtro.dependerDeClave}.`,
        );
      }
    }

    const predeterminados = (dto.cuerpos ?? []).filter(
      (cuerpo) => cuerpo.esPredeterminado,
    );

    if (predeterminados.length > 1) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_025_PREDETERMINADO_DUPLICADO',
        'Solo un cuerpo puede ser el predeterminado.',
      );
    }
  }

  private validarClavesUnicas(
    elementos: Array<{ clave?: string; codigo: string }>,
    grupo: string,
  ): void {
    const vistas = new Set<string>();

    for (const elemento of elementos) {
      const clave = this.clave(elemento.clave ?? elemento.codigo);

      if (vistas.has(clave)) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `La clave ${clave} está repetida en ${grupo}.`,
        );
      }

      vistas.add(clave);
    }
  }

  private validarCodigosUnicos(codigos: string[], grupo: string): void {
    const vistos = new Set<string>();

    for (const codigo of codigos) {
      const normalizado = codigo.trim().toUpperCase();

      if (vistos.has(normalizado)) {
        this.error(
          HttpStatus.BAD_REQUEST,
          'UI_013_CLAVE_DUPLICADA',
          `El código ${normalizado} está repetido en ${grupo}.`,
        );
      }

      vistos.add(normalizado);
    }
  }

  private async validarPantalla(
    dto: GuardarModuloDto,
    manager: EntityManager,
  ): Promise<void> {
    if (dto.pantalla.tipo === 'ESPECIAL' && !dto.pantalla.componenteCodigo) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'componenteCodigo es obligatorio cuando la pantalla es de tipo ESPECIAL.',
      );
    }

    await this.validarIcono(manager, dto.pantalla.iconoOverride);
  }

  private async validarIcono(
    manager: EntityManager,
    icono?: string | null,
  ): Promise<void> {
    if (!icono) return;

    const repo = manager.getRepository(UiIconoPermitido);
    const permitido = await repo.findOne({
      where: { nombre: icono.toLowerCase() },
    });

    if (!permitido || !permitido.activo) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_028_ICONO_NO_PERMITIDO',
        `El ícono "${icono}" no está permitido. Regístrelo en la whitelist.`,
      );
    }
  }

  private async validarPermiso(
    manager: EntityManager,
    permisoId?: string | null,
  ): Promise<void> {
    if (!permisoId) return;

    const existe = await manager
      .getRepository(Permiso)
      .findOne({ where: { id: permisoId } });

    if (!existe) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_033_PERMISO_NO_ENCONTRADO',
        `El permiso ${permisoId} no existe.`,
      );
    }
  }

  private validarJson(valor?: string | null): void {
    if (!valor) return;

    try {
      JSON.parse(valor);
    } catch {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_024_CUERPO_INCOHERENTE',
        'El campo JSON no contiene un JSON válido.',
      );
    }
  }

  private async normalizarPredeterminado(
    manager: EntityManager,
    pantallaId: string,
  ): Promise<void> {
    const repo = manager.getRepository(UiCuerpo);
    const cuerpos = await repo.find({
      where: { pantallaId },
      order: { orden: 'ASC', codigo: 'ASC' },
    });

    if (cuerpos.length === 0) return;

    const predeterminados = cuerpos.filter((cuerpo) => cuerpo.esPredeterminado);

    if (predeterminados.length > 1) {
      this.error(
        HttpStatus.BAD_REQUEST,
        'UI_025_PREDETERMINADO_DUPLICADO',
        'Solo un cuerpo puede ser el predeterminado.',
      );
    }

    if (predeterminados.length === 0) {
      await repo.update(cuerpos[0].id, { esPredeterminado: true });
    }
  }

  private async obtenerPantalla(
    manager: EntityManager,
    pantallaId: string,
    lock = false,
  ): Promise<UiPantalla> {
    const repo = manager.getRepository(UiPantalla);
    const pantalla = await repo.findOne({
      where: { id: pantallaId },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });

    if (!pantalla) {
      this.error(
        HttpStatus.NOT_FOUND,
        'UI_003_PANTALLA_NO_ENCONTRADA',
        'La pantalla indicada no existe.',
      );
    }

    return pantalla;
  }

  private async eliminarMenuSiEsPosible(
    manager: EntityManager,
    menuId: string,
  ): Promise<void> {
    const menuRepo = manager.getRepository(Menu);
    const menu = await menuRepo.findOne({ where: { id: menuId } });

    if (!menu) return;

    const hijos = await menuRepo.count({ where: { parentMenuId: menuId } });

    if (hijos > 0) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_031_MENU_CON_DEPENDENCIAS',
        'El menú del módulo tiene submenús; no se eliminará automáticamente.',
      );
    }

    const accesos = await manager
      .getRepository(Acceso)
      .count({ where: { menuId } });

    if (accesos > 0) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_031_MENU_CON_DEPENDENCIAS',
        'El menú del módulo tiene accesos asignados; no se eliminará automáticamente.',
      );
    }

    await menuRepo.update(menu.id, { activo: false });
    await menuRepo.softDelete(menu.id);
  }

  private async softDeleteFilas<T extends ObjectLiteral & { id: string }>(
    repo: Repository<T>,
    where: Record<string, unknown>,
    antesDeBorrar?: (fila: T) => Record<string, unknown>,
  ): Promise<void> {
    const filas: T[] = await repo.find({
      where: where as FindOptionsWhere<T>,
    });

    for (const fila of filas) {
      if (antesDeBorrar) {
        await repo.update(fila.id, antesDeBorrar(fila) as any);
      }
      await repo.update(fila.id, { activo: false } as any);
      await repo.softDelete(fila.id);
    }
  }

  private clave(valor: string): string {
    return valor.trim().toUpperCase();
  }

  private sinUndefined<T extends Record<string, unknown>>(obj: T): T {
    return Object.fromEntries(
      Object.entries(obj).filter(([, valor]) => valor !== undefined),
    ) as T;
  }

  private snapshot(registro: unknown): Record<string, unknown> {
    return JSON.parse(JSON.stringify(registro)) as Record<string, unknown>;
  }

  private resolverUsuario(usuarioId?: string): string | null {
    return usuarioId ?? ExecutionContextCls.getStore()?.usuarioId ?? null;
  }

  private error(status: number, codigo: string, mensaje: string): never {
    throw new HttpException(
      {
        statusCode: status,
        success: false,
        message: `(${codigo}) ${mensaje}`,
      },
      status,
    );
  }

  private relanzar(error: unknown, codigo: string, mensaje: string): never {
    if (error instanceof HttpException) throw error;

    if (
      !!error &&
      typeof error === 'object' &&
      !!(error as { statusCode?: number }).statusCode &&
      (error as { success?: boolean }).success === false
    ) {
      const custom = error as { statusCode: number };
      throw new HttpException(error, custom.statusCode);
    }

    const numero =
      (error as { number?: number })?.number ??
      (error as { originalError?: { info?: { number?: number } } })
        ?.originalError?.info?.number ??
      (error as { driverError?: { number?: number } })?.driverError?.number;

    if (numero === 2601 || numero === 2627) {
      this.error(
        HttpStatus.CONFLICT,
        'UI_032_CODIGO_DUPLICADO',
        'Ya existe un registro con el mismo código o identificador único.',
      );
    }

    this.customThrowError(error, codigo, mensaje);
  }
}
