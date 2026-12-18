import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  EntityManager,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  MoreThanOrEqual,
  Not,
  Repository,
} from 'typeorm';
import { Acceso } from 'database/entities/acceso.entity';
import { UiVersionConfig } from 'database/entities/ui/ui-version-config.entity';
import { Rol } from 'database/entities/rol.entity';
import { Menu } from 'database/entities/menu.entity';
import { Usuario } from 'database/entities/usuario.entity';
import { BaseService } from 'src/common';
import { PaginationActiveDto } from 'src/common/dto/pagination-active.dto';
import { CreateAccesoDto, UpdateAccesoDto, ReorderAccesoDto } from './dto';
import { AuthorizationExecutorService } from '../usuarios/authorization-executor.service';

/** Ruta y mensaje que viajan en el envelope de mi-menu. */
const RUTA_MI_MENU = 'auth/accesos/mi-menu';
const OK_MENU = 'Menú obtenido correctamente';

/** Ruta y mensaje que viajan en el envelope de mi-menu-web. */
const RUTA_MI_MENU_WEB = 'auth/accesos/mi-menu-web';
const OK_MENU_WEB = 'Menú web obtenido correctamente';

/** Fila cruda del menú tal como la devuelve el QueryBuilder. */
interface FilaMiMenu {
  id: string;
  idPadre: string | null;
  titulo: string;
  icono: string | null;
  rutaPantalla: string | null;
  orden: number | null;
}

@Injectable()
export class AccesosService extends BaseService {
  constructor(
    @Inject('ACCESO_REPOSITORY')
    private readonly accesoRepository: Repository<Acceso>,
    @Inject('ROL_REPOSITORY')
    private readonly rolRepository: Repository<Rol>,
    @Inject('MENU_REPOSITORY')
    private readonly menuRepository: Repository<Menu>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  protected readonly logger = new Logger('AccesosService');
  onModuleInit() {
    // this.$connect();
    this.logger.log('AccesosService initialized');
  }

  /**
   * Crea un nuevo acceso
   * @param createAccesoDto DTO con los datos del acceso a crear
   * @returns Objeto con el resultado de la operación
   */
  // AUT-60
  async create(createAccesoDto: CreateAccesoDto) {
    try {
      const { rolId, menuId, ordenMenu, showApp, showWeb, activo, mainMenuId } =
        createAccesoDto;
      // Verificar si el rol existe
      const rol = await this.rolRepository.findOne({
        where: { id: rolId },
      });

      if (!rol) {
        return this.customThrowError(
          '',
          'AUT-60-01',
          `Rol con ID ${rolId} no encontrado`,
        );
      }

      // Verificar si el menú existe
      const menu = await this.menuRepository.findOne({
        where: { id: menuId },
      });

      if (!menu) {
        return this.customThrowError(
          '',
          'AUT-60-02',
          `Menú con ID ${menuId} no encontrado`,
        );
      }

      // Normalizamos el orden solicitado
      let orderM = Number(ordenMenu) === 0 ? 1 : Number(ordenMenu);
      if (isNaN(orderM)) {
        orderM = 1;
      }

      // ── Búsquedas previas a la escritura (cálculo de orden) ──
      // El acceso principal trabaja sobre los menús raíz (mainMenuId NULL);
      // el de submenú, sobre los hermanos del padre indicado.
      const whereRama = menu.principal
        ? { rolId, mainMenuId: IsNull() }
        : { rolId, mainMenuId };

      let menusADesplazar: Acceso[] = [];

      if (orderM < 100) {
        // Si es necesario mover de lugar a los menus, leemos primero el listado
        menusADesplazar = await this.accesoRepository.find({
          where: { ...whereRama, ordenMenu: MoreThanOrEqual(orderM) },
          order: { ordenMenu: 'ASC' },
        });
      } else {
        // Order >= 100 para mandar el acceso al final
        const maxOrder = await this.accesoRepository.findOne({
          where: whereRama,
          order: { ordenMenu: 'DESC' },
        });
        if (maxOrder) {
          orderM = maxOrder.ordenMenu + 1;
        } else {
          // Si no se encontró un orden máximo, no hay menus en la rama
          orderM = 1;
        }
      }

      // PUNTO DE CONTROL: validaciones y búsquedas completadas,
      // justo antes de la primera escritura en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      // Recorremos los menus y les sumamos 1 al ordenMenu y guardamos
      for (const menuRol of menusADesplazar) {
        menuRol.ordenMenu = menuRol.ordenMenu + 1;
        await this.accesoRepository.save(menuRol);
      }

      // Creamos el acceso (principal o submenú)
      const acceso = await this.accesoRepository.create({
        rolId: rolId,
        menuId: menuId,
        ordenMenu: orderM,
        showApp: showApp,
        showWeb: showWeb,
        activo: activo,
        mainMenuId: mainMenuId !== undefined ? mainMenuId : undefined,
      });
      const accesoSaved = await this.accesoRepository.save(acceso);
      await this.incrementarVersionUi(this.accesoRepository.manager);

      return this.customSuccessResponse(
        accesoSaved,
        null,
        HttpStatus.CREATED,
        'Acceso creado exitosamente',
        'auth/accesos',
      );
    } catch (error) {
      // El 428 del punto de autorización debe llegar intacto al filtro
      // global (patrón de usuarios.service.ts): no se reenvuelve.
      if (error instanceof HttpException) throw error;
      if (
        error &&
        typeof error === 'object' &&
        error.statusCode &&
        error.success === false
      ) {
        throw error;
      }
      this.customThrowError(error, 'AUT-60', 'Error al crear acceso');
    }
  }

  /**
   * Obtiene todos los accesos con paginación y filtros
   * @param paginationActiveDto DTO con los parámetros de paginación y filtros
   * @returns Objeto con el resultado de la operación
   */
  // AUT-61
  async findAll(paginationActiveDto: PaginationActiveDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        activo,
      } = paginationActiveDto;

      // Configurar las condiciones de búsqueda
      const whereConditions: any = {};

      if (activo !== undefined) {
        whereConditions.activo = activo;
      }

      // Consulta para obtener los accesos
      const queryBuilder = this.accesoRepository
        .createQueryBuilder('acceso')
        .leftJoinAndSelect('acceso.rol', 'rol')
        .leftJoinAndSelect('acceso.menu', 'menu')
        .where(whereConditions);

      // Agregar búsqueda si se proporciona
      if (busqueda) {
        queryBuilder.andWhere(
          '(rol.nombre LIKE :search OR menu.label LIKE :search)',
          { search: `%${busqueda}%` },
        );
      }

      // Paginación y ordenamiento
      const [accesos, total] = await queryBuilder
        .take(limit)
        .skip((page - 1) * limit)
        .orderBy('acceso.created_at', 'DESC')
        .getManyAndCount();

      const metadata = { total, page, limit };

      return this.customSuccessResponse(
        accesos,
        metadata,
        HttpStatus.OK,
        'Accesos listados correctamente',
        'auth/accesos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-61', 'Error encontrando accesos');
    }
  }

  /**
   * Obtiene un acceso por ID
   * @param id ID del acceso a buscar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-62
  async findOne(id: string) {
    try {
      const acceso = await this.accesoRepository.findOne({
        where: { id },
        relations: ['rol', 'menu'],
      });

      if (!acceso) {
        return this.customThrowError(
          '',
          'AUT-62-01',
          `Acceso con ID ${id} no encontrado`,
        );
      }

      return this.customSuccessResponse(
        acceso,
        null,
        HttpStatus.OK,
        'Acceso encontrado',
        'auth/accesos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-62', 'Error encontrando acceso');
    }
  }

  /**
   * Reordena un acceso dentro de su rama (mismo rolId + mainMenuId).
   * Desplaza a los hermanos en una sola transacción para no duplicar ordenMenu.
   */
  // AUT-66
  async reorder(reorderAccesoDto: ReorderAccesoDto) {
    try {
      const { id } = reorderAccesoDto;
      let { nuevoOrden } = reorderAccesoDto;

      const acceso = await this.accesoRepository.findOne({ where: { id } });
      if (!acceso) {
        return this.customThrowError(
          '',
          'AUT-66-01',
          `Acceso con ID ${id} no encontrado`,
        );
      }

      // Coherente con create(): 0 se trata como primera posición (1).
      if (nuevoOrden === 0) {
        nuevoOrden = 1;
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de abrir
      // la transacción que escribe en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      const actualizado = await this.accesoRepository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(Acceso);
          const accesoLocked = await repo.findOne({
            where: { id },
            lock: { mode: 'pessimistic_write' },
          });
          if (!accesoLocked) {
            throw {
              statusCode: HttpStatus.BAD_REQUEST,
              success: false,
              message: `Acceso con ID ${id} no encontrado`,
            };
          }

          const ordenActual = accesoLocked.ordenMenu;
          const rolId = accesoLocked.rolId;
          const mainMenuId = accesoLocked.mainMenuId ?? null;

          const maxQb = repo
            .createQueryBuilder('acceso')
            .select('MAX(acceso.ordenMenu)', 'max')
            .where('acceso.rolId = :rolId', { rolId });
          this.applyRamaFilter(maxQb, mainMenuId);
          const rawMax = await maxQb.getRawOne<{ max: number | null }>();
          const maxOrden = Number(rawMax?.max) || ordenActual;
          if (nuevoOrden > maxOrden) {
            nuevoOrden = maxOrden;
          }

          if (nuevoOrden === ordenActual) {
            return accesoLocked;
          }

          const shiftQb = repo
            .createQueryBuilder()
            .update(Acceso)
            .where('rolId = :rolId', { rolId })
            .andWhere('id != :id', { id })
            .andWhere('deleted_at IS NULL');
          this.applyRamaFilter(shiftQb, mainMenuId, false);

          if (nuevoOrden < ordenActual) {
            // Sube (ej. 5 → 2): +1 a los que están entre 2 y 4.
            shiftQb
              .set({ ordenMenu: () => 'ordenMenu + 1' })
              .andWhere(
                'ordenMenu >= :nuevoOrden AND ordenMenu < :ordenActual',
                { nuevoOrden, ordenActual },
              );
          } else {
            // Baja (ej. 2 → 5): -1 a los que están entre 3 y 5.
            shiftQb
              .set({ ordenMenu: () => 'ordenMenu - 1' })
              .andWhere(
                'ordenMenu > :ordenActual AND ordenMenu <= :nuevoOrden',
                { nuevoOrden, ordenActual },
              );
          }

          await shiftQb.execute();

          accesoLocked.ordenMenu = nuevoOrden;
          return repo.save(accesoLocked);
        },
      );
      await this.incrementarVersionUi(this.accesoRepository.manager);

      return this.customSuccessResponse(
        actualizado,
        null,
        HttpStatus.OK,
        'Acceso reordenado exitosamente',
        'auth/accesos',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error &&
        typeof error === 'object' &&
        error.statusCode &&
        error.success === false
      ) {
        throw error;
      }
      this.customThrowError(error, 'AUT-66', 'Error al reordenar acceso');
    }
  }

  private applyRamaFilter(
    qb: {
      andWhere: (where: string, params?: Record<string, unknown>) => unknown;
    },
    mainMenuId: string | null,
    useAlias = true,
  ) {
    const column = useAlias ? 'acceso.mainMenuId' : 'mainMenuId';
    if (mainMenuId === null) {
      qb.andWhere(`${column} IS NULL`);
    } else {
      qb.andWhere(`${column} = :mainMenuId`, { mainMenuId });
    }
  }

  /**
   * Actualiza un acceso
   * @param id ID del acceso a actualizar
   * @param updateAccesoDto DTO con los datos del acceso a actualizar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-63
  async update(id: string, updateAccesoDto: UpdateAccesoDto) {
    try {
      const acceso = await this.accesoRepository.findOne({
        where: { id },
      });
      if (!acceso) {
        return this.customThrowError(
          '',
          'AUT-63-01',
          `Acceso con ID ${id} no encontrado`,
        );
      }

      // Verificar si el rol existe (si se está actualizando)
      if (updateAccesoDto.rolId && updateAccesoDto.rolId !== acceso.rolId) {
        const rol = await this.rolRepository.findOne({
          where: { id: updateAccesoDto.rolId },
        });

        if (!rol) {
          return this.customThrowError(
            '',
            'AUT-63-02',
            `Rol con ID ${updateAccesoDto.rolId} no encontrado`,
          );
        }
      }

      // Verificar si el menú existe (si se está actualizando)
      if (updateAccesoDto.menuId && updateAccesoDto.menuId !== acceso.menuId) {
        const menu = await this.menuRepository.findOne({
          where: { id: updateAccesoDto.menuId },
        });

        if (!menu) {
          return this.customThrowError(
            '',
            'AUT-63-03',
            `Menú con ID ${updateAccesoDto.menuId} no encontrado`,
          );
        }
      }

      // Verificar si el mainMenuId existe (si se está actualizando)
      if (
        updateAccesoDto.mainMenuId &&
        updateAccesoDto.mainMenuId !== acceso.mainMenuId
      ) {
        const mainMenu = await this.menuRepository.findOne({
          where: { id: updateAccesoDto.mainMenuId },
        });

        if (!mainMenu) {
          return this.customThrowError(
            '',
            'AUT-63-04',
            `Menú principal con ID ${updateAccesoDto.mainMenuId} no encontrado`,
          );
        }
      }

      // Verificar si ya existe otro acceso con la misma combinación rol-menú (si se están actualizando)
      if (
        (updateAccesoDto.rolId && updateAccesoDto.rolId !== acceso.rolId) ||
        (updateAccesoDto.menuId && updateAccesoDto.menuId !== acceso.menuId)
      ) {
        const existingAcceso = await this.accesoRepository.findOne({
          where: {
            rolId: updateAccesoDto.rolId || acceso.rolId,
            menuId: updateAccesoDto.menuId || acceso.menuId,
            id: Not(id),
          },
        });

        if (existingAcceso) {
          return this.customThrowError(
            '',
            'AUT-63-05',
            `Ya existe otro acceso para esta combinación de rol y menú`,
          );
        }
      }

      // PUNTO DE CONTROL: todas las validaciones y búsquedas previas
      // (existencia de acceso, rol, menú, menú principal y duplicados)
      // ya fueron resueltas; a partir de aquí solo hay escrituras.
      await this.executor.verificarPuntoDeAutorizacion();

      // Si el orden no cambia, solo actualizamos los campos que cambian
      if (acceso.ordenMenu === updateAccesoDto.ordenMenu) {
        Object.assign(acceso, updateAccesoDto);
        updateAccesoDto = await this.accesoRepository.save(acceso);
      }

      // Para los submenus, revisamos el orden y los actualizamos
      if (
        updateAccesoDto.ordenMenu !== undefined &&
        updateAccesoDto.ordenMenu !== acceso.ordenMenu
      ) {
        const oldOrder = acceso.ordenMenu || 1;
        const newOrderRaw = Number(updateAccesoDto.ordenMenu);
        let newOrder = isNaN(newOrderRaw) ? 1 : newOrderRaw;

        const oldRolId = acceso.rolId;
        const oldMainMenuId =
          acceso.mainMenuId === undefined ? null : acceso.mainMenuId;
        const newRolId = updateAccesoDto.rolId || acceso.rolId;
        const newMainMenuId =
          updateAccesoDto.mainMenuId === undefined
            ? oldMainMenuId
            : updateAccesoDto.mainMenuId === null
              ? null
              : updateAccesoDto.mainMenuId;

        const buildWhere = (
          rolIdVal: string,
          mainMenuIdVal: any,
          orderCond: any,
        ) => {
          const where: any = { rolId: rolIdVal, ordenMenu: orderCond };
          if (mainMenuIdVal === null) {
            where.mainMenuId = IsNull();
          } else {
            where.mainMenuId = mainMenuIdVal;
          }
          return where;
        };

        // Movimiento dentro del mismo grupo (mismo rol y mismo mainMenu)
        if (oldRolId === newRolId && oldMainMenuId === newMainMenuId) {
          if (newOrder < oldOrder) {
            // mover hacia arriba: incrementar +1 a los que están entre newOrder .. oldOrder-1
            const items = await this.accesoRepository.find({
              where: buildWhere(
                newRolId,
                newMainMenuId,
                MoreThanOrEqual(newOrder),
              ),
              order: { ordenMenu: 'ASC' },
            });
            for (const it of items) {
              if (it.ordenMenu >= newOrder && it.ordenMenu < oldOrder) {
                it.ordenMenu = it.ordenMenu + 1;
                await this.accesoRepository.save(it);
              }
            }
          } else {
            // mover hacia abajo: decrementar -1 a los que están entre oldOrder+1 .. newOrder
            const items = await this.accesoRepository.find({
              where: buildWhere(
                newRolId,
                newMainMenuId,
                LessThanOrEqual(newOrder),
              ),
              order: { ordenMenu: 'ASC' },
            });
            for (const it of items) {
              if (it.ordenMenu <= newOrder && it.ordenMenu > oldOrder) {
                it.ordenMenu = it.ordenMenu - 1;
                await this.accesoRepository.save(it);
              }
            }
          }
        } else {
          // Movimiento entre grupos (cambia rol o mainMenu)
          // 1) Cerrar hueco en el grupo antiguo: decrementar -1 a los > oldOrder
          const itemsOld = await this.accesoRepository.find({
            where: buildWhere(oldRolId, oldMainMenuId, MoreThan(oldOrder)),
            order: { ordenMenu: 'ASC' },
          });
          for (const it of itemsOld) {
            it.ordenMenu = it.ordenMenu - 1;
            await this.accesoRepository.save(it);
          }

          // 2) Abrir espacio en el nuevo grupo: si newOrder >= 100 -> append al final, sino incrementar +1 a >= newOrder
          if (newOrder >= 100) {
            const maxOrder = await this.accesoRepository.findOne({
              where:
                newMainMenuId === null
                  ? { rolId: newRolId, mainMenuId: IsNull() }
                  : { rolId: newRolId, mainMenuId: newMainMenuId },
              order: { ordenMenu: 'DESC' },
            });
            newOrder = maxOrder ? maxOrder.ordenMenu + 1 : 1;
          } else {
            const itemsNew = await this.accesoRepository.find({
              where: buildWhere(
                newRolId,
                newMainMenuId,
                MoreThanOrEqual(newOrder),
              ),
              order: { ordenMenu: 'ASC' },
            });
            for (const it of itemsNew) {
              it.ordenMenu = it.ordenMenu + 1;
              await this.accesoRepository.save(it);
            }
          }
        }

        updateAccesoDto.ordenMenu = newOrder;
      }
      // if(acceso.mainMenuId){
      //   let orderM = updateAccesoDto.ordenMenu || 1;
      //   // Validamos si se va a mover hacia arriba o hacia abajo
      //   if(orderM < acceso.ordenMenu){
      //     const submenusSiguentesRol = await this.accesoRepository.find({
      //       where: { rolId: updateAccesoDto.rolId, mainMenuId: updateAccesoDto.mainMenuId, ordenMenu: LessThanOrEqual(orderM) },
      //       order: { ordenMenu: 'ASC' },
      //     });
      //     // Recorremos los submenus y les sumamos 1 al ordenMenu y guardamos
      //     for (const submenuRol of submenusSiguentesRol) {
      //       submenuRol.ordenMenu = submenuRol.ordenMenu + 1;
      //       await this.accesoRepository.save(submenuRol);
      //     }
      //   } else {
      //     const submenusAnterioresRol = await this.accesoRepository.find({
      //       where: { rolId: updateAccesoDto.rolId, mainMenuId: updateAccesoDto.mainMenuId, ordenMenu: MoreThanOrEqual(orderM) },
      //       order: { ordenMenu: 'ASC' },
      //     });
      //     // Recorremos los submenus y les sumamos 1 al ordenMenu y guardamos
      //     for (const submenuRol of submenusAnterioresRol) {
      //       submenuRol.ordenMenu = submenuRol.ordenMenu -1;
      //       await this.accesoRepository.save(submenuRol);
      //     }
      //   }
      // }

      // Actualizar los campos del acceso
      Object.assign(acceso, updateAccesoDto);

      const updatedAcceso = await this.accesoRepository.save(acceso);
      await this.incrementarVersionUi(this.accesoRepository.manager);

      return this.customSuccessResponse(
        updatedAcceso,
        null,
        HttpStatus.OK,
        'Acceso actualizado exitosamente',
        'auth/accesos',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error &&
        typeof error === 'object' &&
        error.statusCode &&
        error.success === false
      ) {
        throw error;
      }
      this.customThrowError(error, 'AUT-63', 'Error al actualizar acceso');
    }
  }

  /**
   * Elimina un acceso
   * @param id ID del acceso a eliminar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-64
  async remove(id: string) {
    try {
      let accesoDeleted = {};
      const acceso = await this.accesoRepository.findOne({
        where: { id },
      });

      if (!acceso) {
        return this.customThrowError(
          '',
          'AUT-64-01',
          `Acceso con ID ${id} no encontrado`,
        );
      }

      // Buscamos el menu asociado al acceso
      const menu = await this.menuRepository.findOne({
        where: { id: acceso.menuId },
      });
      if (!menu) {
        return this.customThrowError(
          '',
          'AUT-64-01',
          `Menú con ID ${acceso.menuId} no encontrado`,
        );
      }

      // ── Búsquedas previas a la escritura ──
      // Si es menú principal: sus submenús hijos y los hermanos a renumerar.
      // Si es submenú: solo sus hermanos a renumerar.
      let submenusHijos: Acceso[] = [];
      let principalesPorRenumerar: Acceso[] = [];
      let submenusPorRenumerar: Acceso[] = [];

      // Verificamos si es un menu principal o un submenu
      if (menu.principal) {
        submenusHijos = await this.accesoRepository.find({
          where: { rolId: acceso.rolId, mainMenuId: menu.id },
        });
        principalesPorRenumerar = await this.accesoRepository.find({
          where: {
            rolId: acceso.rolId,
            mainMenuId: IsNull(),
            ordenMenu: MoreThan(acceso.ordenMenu || 1),
          },
          order: { ordenMenu: 'ASC' },
        });
      } else {
        submenusPorRenumerar = await this.accesoRepository.find({
          where: {
            rolId: acceso.rolId,
            mainMenuId: acceso.mainMenuId,
            ordenMenu: MoreThan(acceso.ordenMenu || 1),
          },
          order: { ordenMenu: 'ASC' },
        });
      }

      // PUNTO DE CONTROL: validaciones y búsquedas completadas,
      // justo antes de la primera escritura en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      // Verificamos si es un menu principal o un submenu
      if (menu.principal) {
        // Si hay submenus, los eliminamos
        for (const submenu of submenusHijos) {
          accesoDeleted = await this.accesoRepository.softDelete({
            id: submenu.id,
          });
        }
        // Eliminamos el menú principal
        accesoDeleted = await this.accesoRepository.softDelete({
          id: acceso.id,
        });
        // Reordenar el resto de menus principales
        for (const mainMenu of principalesPorRenumerar) {
          mainMenu.ordenMenu = mainMenu.ordenMenu - 1;
          await this.accesoRepository.save(mainMenu);
        }
      } else {
        // Reordenar el resto de submenus
        for (const submenu of submenusPorRenumerar) {
          submenu.ordenMenu = submenu.ordenMenu - 1;
          await this.accesoRepository.save(submenu);
        }
        // Si es un submenu, eliminamos solo el submenu
        accesoDeleted = await this.accesoRepository.softDelete({
          id: acceso.id,
        });
      }

      await this.accesoRepository.remove(acceso);
      await this.incrementarVersionUi(this.accesoRepository.manager);

      return this.customSuccessResponse(
        acceso,
        null,
        HttpStatus.OK,
        'Acceso eliminado exitosamente',
        'auth/accesos',
      );
    } catch (error) {
      // El 428 del punto de autorización debe llegar intacto al filtro global.
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-64', 'Error eliminando acceso');
    }
  }

  /**
   * Obtiene los accesos por rol
   * @param id ID del rol
   * @returns Objeto con el resultado de la operación
   */
  // AUT-65
  async findAccesoByRol(rolId: string) {
    try {
      const rol = await this.rolRepository.findOneBy({ id: rolId });
      if (!rol) {
        return this.customThrowError(
          '',
          'AUT-65-01',
          `Rol con ID ${rolId} no encontrado`,
        );
      }

      const accesos: any[] = [];

      const mainMenus = await this.accesoRepository.find({
        where: { rolId: rolId, mainMenuId: IsNull() },
        order: { ordenMenu: 'ASC' },
      });

      //Recorremos los accesos y buscamos los submenus
      for (const mainMenu of mainMenus) {
        const accesoTemp = {
          accesoId: mainMenu.id,
          ordenMenu: mainMenu.ordenMenu,
          showApp: mainMenu.showApp,
          showWeb: mainMenu.showWeb,
          activo: mainMenu.activo,
          menu: {},
          subMenus: [] as any[],
          menuId: mainMenu.menuId,
          rolId: rolId,
        };

        const menu = await this.menuRepository.findOne({
          where: { id: mainMenu.menuId },
        });

        if (menu) {
          accesoTemp.menu = menu || {};

          const subAccesos = await this.accesoRepository.find({
            where: { rolId: rolId, mainMenuId: mainMenu.menuId },
            order: { ordenMenu: 'ASC' },
            relations: ['menu'],
          });

          // Si hay subaccesos, los agregamos al acceso
          if (subAccesos.length > 0) {
            for (const subAcceso of subAccesos) {
              const subAccesoTemp = {
                accesoId: subAcceso.id,
                ordenMenu: subAcceso.ordenMenu,
                showApp: subAcceso.showApp,
                showWeb: subAcceso.showWeb,
                activo: subAcceso.activo,
                menu: subAcceso.menu,
                menuId: subAcceso.menuId,
                rolId: rolId,
              };
              if (subAcceso.menu) {
                accesoTemp.subMenus.push(subAccesoTemp);
              }
            }
          } else {
            // Si no hay subaccesos, aseguramos que el array esté presente
            accesoTemp.subMenus = [];
          }

          accesos.push(accesoTemp);
        }
      }

      const metadata = { total: accesos.length };
      return this.customSuccessResponse(
        accesos,
        metadata,
        HttpStatus.OK,
        'Accesos listados correctamente',
        'auth/accesos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-65', 'Error al listar accesos por rol');
    }
  }

  /**
   * Menú de la app para el usuario del token: plano y listo para pintar.
   * Filtra por rol (auth.Acceso), por showApp y por TipoUsuario del usuario.
   */
  // AUT-96
  async miMenu(usuario: Usuario) {
    try {
      const rolId = usuario?.rol?.id ?? usuario?.rolId;
      if (!rolId) {
        return this.customSuccessResponse(
          [],
          { total: 0 },
          HttpStatus.OK,
          OK_MENU,
          RUTA_MI_MENU,
        );
      }

      const tipoUsuario = usuario?.tipoUsuario?.trim().toUpperCase() || null;

      const qb = this.accesoRepository
        .createQueryBuilder('a')
        .innerJoin(Menu, 'm', 'm.id = a.menuId')
        .select([
          'm.id AS id',
          'a.mainMenuId AS idPadre',
          'm.label AS titulo',
          'm.icono AS icono',
          'm.pathApp AS rutaPantalla',
          'a.ordenMenu AS orden',
        ])
        .where('a.rolId = :rolId', { rolId })
        .andWhere('a.showApp = 1')
        .andWhere('a.activo = 1')
        .andWhere('a.deleted_at IS NULL')
        .andWhere('m.activo = 1')
        .andWhere('m.deleted_at IS NULL');

      // Audiencia: sin lista, la opción es para todos; con lista, el tipo del
      // usuario debe estar en ella. Sin tipo solo ve las opciones sin lista.
      if (tipoUsuario) {
        qb.andWhere(
          `(m.tiposUsuario IS NULL OR ${this.listaContiene('m.tiposUsuario', 'patronTipo')})`,
          { patronTipo: this.patronLista(tipoUsuario) },
        );
      } else {
        qb.andWhere('m.tiposUsuario IS NULL');
      }

      const filas = await qb
        .orderBy('a.ordenMenu', 'ASC')
        .getRawMany<FilaMiMenu>();

      // Un hijo cuyo padre no pasó el filtro no se puede pintar: se descarta
      // para no dejar opciones huérfanas e invisibles en el teléfono.
      const visibles = new Set(filas.map((fila) => String(fila.id)));
      const menu = filas
        .filter((fila) => !fila.idPadre || visibles.has(String(fila.idPadre)))
        .map((fila) => ({
          id: String(fila.id),
          idPadre: fila.idPadre ? String(fila.idPadre) : null,
          titulo: fila.titulo,
          icono: fila.icono ?? null,
          rutaPantalla: fila.rutaPantalla ?? null,
          orden: fila.orden ?? 0,
        }));

      return this.customSuccessResponse(
        menu,
        { total: menu.length },
        HttpStatus.OK,
        OK_MENU,
        RUTA_MI_MENU,
      );
    } catch (error) {
      this.customThrowError(
        error,
        'AUT-96',
        'Error al obtener el menú del usuario',
      );
    }
  }

  /**
   * Menú web del usuario del token: árbol listo para el sidebar.
   *
   * A diferencia de `findAccesoByRol` (vista administrativa), aquí se filtra
   * por la configuración vigente: acceso activo, `showWeb` y menú activo. Un
   * submenú cuyo padre no pasó el filtro tampoco se devuelve, para no dejar
   * enlaces huérfanos que el usuario no puede alcanzar.
   *
   * Mantiene la misma forma que `findAccesoByRol` para no romper los modelos
   * del frontend.
   */
  // AUT-97
  async miMenuWeb(usuario: Usuario) {
    try {
      const rolId = usuario?.rol?.id ?? usuario?.rolId;
      if (!rolId) {
        return this.customSuccessResponse(
          [],
          { total: 0 },
          HttpStatus.OK,
          OK_MENU_WEB,
          RUTA_MI_MENU_WEB,
        );
      }

      const tipoUsuario = usuario?.tipoUsuario?.trim().toUpperCase() || null;

      const principales = await this.accesoRepository
        .createQueryBuilder('a')
        .innerJoinAndSelect('a.menu', 'm')
        .where('a.rolId = :rolId', { rolId })
        .andWhere('a.mainMenuId IS NULL')
        .andWhere('a.activo = 1')
        .andWhere('a.showWeb = 1')
        .andWhere('a.deleted_at IS NULL')
        .andWhere('m.activo = 1')
        .andWhere('m.deleted_at IS NULL')
        .andWhere(
          `(m.tiposUsuario IS NULL OR ${this.listaContiene('m.tiposUsuario', 'patronTipo')})`,
          { patronTipo: tipoUsuario ? this.patronLista(tipoUsuario) : null },
        )
        .orderBy('a.ordenMenu', 'ASC')
        .getMany();

      const accesos: any[] = [];

      for (const principal of principales) {
        const subMenus = await this.accesoRepository
          .createQueryBuilder('a')
          .innerJoinAndSelect('a.menu', 'm')
          .where('a.rolId = :rolId', { rolId })
          .andWhere('a.mainMenuId = :padreId', { padreId: principal.menuId })
          .andWhere('a.activo = 1')
          .andWhere('a.showWeb = 1')
          .andWhere('a.deleted_at IS NULL')
          .andWhere('m.activo = 1')
          .andWhere('m.deleted_at IS NULL')
          .andWhere(
            `(m.tiposUsuario IS NULL OR ${this.listaContiene('m.tiposUsuario', 'patronTipo')})`,
            { patronTipo: tipoUsuario ? this.patronLista(tipoUsuario) : null },
          )
          .orderBy('a.ordenMenu', 'ASC')
          .getMany();

        accesos.push({
          accesoId: principal.id,
          ordenMenu: principal.ordenMenu,
          showApp: principal.showApp,
          showWeb: principal.showWeb,
          activo: principal.activo,
          menu: principal.menu,
          subMenus: subMenus.map((sub) => ({
            accesoId: sub.id,
            ordenMenu: sub.ordenMenu,
            showApp: sub.showApp,
            showWeb: sub.showWeb,
            activo: sub.activo,
            menu: sub.menu,
            menuId: sub.menuId,
            rolId,
          })),
          menuId: principal.menuId,
          rolId,
        });
      }

      return this.customSuccessResponse(
        accesos,
        { total: accesos.length },
        HttpStatus.OK,
        OK_MENU_WEB,
        RUTA_MI_MENU_WEB,
      );
    } catch (error) {
      this.customThrowError(
        error,
        'AUT-97',
        'Error al obtener el menú web del usuario',
      );
    }
  }

  /**
   * Condición "la lista separada por comas contiene el valor", con coincidencia
   * exacta: se envuelve en comas para que "ANA" no case con "MARIANA".
   * ESCAPE '!' y no la barra invertida, que TypeORM elimina del SQL.
   */
  private listaContiene(columna: string, parametro: string): string {
    return `(',' + REPLACE(${columna}, ' ', '') + ',') LIKE :${parametro} ESCAPE '!'`;
  }

  /** Patrón LIKE para listaContiene, con los comodines escapados. */
  private patronLista(valor: string): string {
    return `%,${valor.replace(/[!%_[]/g, (c) => `!${c}`)},%`;
  }

  /**
   * Los accesos forman parte del menú del usuario, por lo que cualquier
   * alta/edición/baja/reordenamiento invalida el ETag global de UI.
   */
  private async incrementarVersionUi(manager: EntityManager): Promise<void> {
    const repo = manager.getRepository(UiVersionConfig);
    const actual = await repo.findOne({ where: { id: 1 } });
    if (actual) {
      actual.version = (actual.version ?? 1) + 1;
      await repo.save(actual);
      return;
    }
    await repo.save(repo.create({ id: 1, version: 2 }));
  }
}
