import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { EntityManager, Like, Repository } from 'typeorm';
import { Menu } from 'database/entities/menu.entity';
import { Acceso } from 'database/entities/acceso.entity';
import { UiPantalla } from 'database/entities/ui/ui-pantalla.entity';
import { UiVersionConfig } from 'database/entities/ui/ui-version-config.entity';
import { BaseService } from 'src/common';
import { PaginationActiveDto } from 'src/common/dto/pagination-active.dto';
import { CreateMenuDto, UpdateMenuDto } from './dto';
import { errorMenu, validarMenu } from './menu.validation';
import { AuthorizationExecutorService } from '../usuarios/authorization-executor.service';

@Injectable()
export class MenuService extends BaseService {
  constructor(
    @Inject('MENU_REPOSITORY')
    private readonly menuRepository: Repository<Menu>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  protected readonly logger = new Logger('MenuService');
  onModuleInit() {
    // this.$connect();
    this.logger.log('MenuService initialized');
  }

  /**
   * Crea un nuevo menú
   * @param createMenuDto DTO con los datos del menú a crear
   * @returns Objeto con el resultado de la operación
   */
  // AUT-50
  async create(createMenuDto: CreateMenuDto) {
    try {
      // Validaciones de unicidad, jerarquía e ícono (compartidas con el
      // endpoint transaccional de módulos).
      const datos = await validarMenu(
        this.menuRepository.manager,
        createMenuDto,
      );

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      // Crear el menú
      const menu = this.menuRepository.create({
        ...createMenuDto,
        ...datos,
      });

      const savedMenu = await this.menuRepository.save(menu);
      await this.incrementarVersionUi(this.menuRepository.manager);

      return this.customSuccessResponse(
        savedMenu,
        null,
        HttpStatus.CREATED,
        'Menú creado exitosamente',
        'auth/menu',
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
      this.customThrowError(error, 'AUT-50', 'Error al crear menú');
    }
  }

  /**
   * Obtiene todos los menús con paginación y filtros
   * @param paginationActiveDto DTO con los parámetros de paginación y filtros
   * @returns Objeto con el resultado de la operación
   */
  // AUT-51
  async findAll(paginationActiveDto: PaginationActiveDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        activo,
        principal,
        todos,
      } = paginationActiveDto;

      // Configurar las condiciones de búsqueda
      const whereConditions: any = {};

      if (busqueda) {
        whereConditions.label = Like(`%${busqueda}%`);
      }

      if (activo !== undefined) {
        whereConditions.activo = activo;
      }

      if (principal !== undefined) {
        whereConditions.principal = principal;
      }

      //Si viene el parámetro todos, entonces devolvemos todos los menús sin paginación
      if (todos) {
        const [menus, total] = await this.menuRepository.findAndCount({
          where: whereConditions,
          order: {
            created_at: 'DESC',
          },
        });
        const metadata = { total, page, limit };

        return this.customSuccessResponse(
          menus,
          metadata,
          HttpStatus.OK,
          'Menús listados correctamente',
          'auth/menu',
        );
      }

      // Consulta para obtener los menús
      const [menus, total] = await this.menuRepository.findAndCount({
        where: whereConditions,
        take: limit,
        skip: (page - 1) * limit,
        order: {
          created_at: 'DESC',
        },
      });

      const metadata = { total, page, limit };

      return this.customSuccessResponse(
        menus,
        metadata,
        HttpStatus.OK,
        'Menús listados correctamente',
        'auth/menu',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-51', 'Error encontrando menús');
    }
  }

  /**
   * Obtiene un menú por ID
   * @param id ID del menú a buscar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-52
  async findOne(id: string) {
    try {
      const menu = await this.menuRepository.findOne({
        where: { id },
        relations: ['accesos'],
      });

      if (!menu) {
        return this.customThrowError(
          '',
          'AUT-52-01',
          `Menú con ID ${id} no encontrado`,
        );
      }

      return this.customSuccessResponse(
        menu,
        null,
        HttpStatus.OK,
        'Menú encontrado',
        'auth/menu',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-52', 'Error encontrando menú');
    }
  }

  /**
   * Actualiza un menú
   * @param id ID del menú a actualizar
   * @param updateMenuDto DTO con los datos del menú a actualizar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-53
  async update(id: string, updateMenuDto: UpdateMenuDto) {
    try {
      const menu = await this.menuRepository.findOne({ where: { id } });
      if (!menu) {
        return this.customThrowError(
          '',
          'AUT-53-01',
          `Menú con ID ${id} no encontrado`,
        );
      }

      // Se valida el estado resultante (no solo los campos enviados), porque
      // quitar el padre de un submenú o invertir `principal` también puede
      // dejar el menú inconsistente.
      const datos = await validarMenu(
        this.menuRepository.manager,
        {
          label: updateMenuDto.label ?? menu.label,
          descripcion: updateMenuDto.descripcion ?? menu.descripcion,
          pathApp: updateMenuDto.pathApp ?? menu.pathApp,
          pathWeb: updateMenuDto.pathWeb ?? menu.pathWeb,
          icono: updateMenuDto.icono ?? menu.icono,
          color: updateMenuDto.color ?? menu.color,
          principal: updateMenuDto.principal ?? menu.principal,
          parentMenuId:
            updateMenuDto.parentMenuId !== undefined
              ? updateMenuDto.parentMenuId
              : menu.parentMenuId,
          orden: updateMenuDto.orden ?? menu.orden,
          activo: updateMenuDto.activo ?? menu.activo,
        },
        id,
      );

      // PUNTO DE CONTROL: validaciones y búsquedas completadas,
      // justo antes de la primera escritura en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      // Actualizar los campos del menú
      Object.assign(menu, updateMenuDto, datos);

      const updatedMenu = await this.menuRepository.save(menu);
      await this.incrementarVersionUi(this.menuRepository.manager);

      return this.customSuccessResponse(
        updatedMenu,
        null,
        HttpStatus.OK,
        'Menú actualizado exitosamente',
        'auth/menu',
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
      this.customThrowError(error, 'AUT-53', 'Error al actualizar menú');
    }
  }

  /**
   * Elimina un menú
   * @param id ID del menú a eliminar
   * @returns Objeto con el resultado de la operación
   */
  // AUT-54
  async remove(id: string) {
    try {
      const menu = await this.menuRepository.findOne({ where: { id } });

      if (!menu) {
        return this.customThrowError(
          '',
          'AUT-54-01',
          `Menú con ID ${id} no encontrado`,
        );
      }

      const manager = this.menuRepository.manager;

      const hijos = await this.menuRepository.count({
        where: { parentMenuId: id },
      });

      if (hijos > 0) {
        errorMenu(
          HttpStatus.CONFLICT,
          'UI_031_MENU_CON_DEPENDENCIAS',
          `El menú tiene ${hijos} submenú(s) asociado(s). Elimínelos primero.`,
        );
      }

      const pantalla = await manager.getRepository(UiPantalla).findOne({
        where: { menuId: id },
      });

      if (pantalla) {
        errorMenu(
          HttpStatus.CONFLICT,
          'UI_031_MENU_CON_DEPENDENCIAS',
          `El menú tiene la pantalla dinámica ${pantalla.codigo} asociada.`,
        );
      }

      const accesos = await manager.getRepository(Acceso).count({
        where: { menuId: id },
      });

      if (accesos > 0) {
        errorMenu(
          HttpStatus.CONFLICT,
          'UI_031_MENU_CON_DEPENDENCIAS',
          `El menú tiene ${accesos} acceso(s) asignado(s) a roles.`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.menuRepository.update(id, { activo: false });
      await this.menuRepository.softDelete(id);
      await this.incrementarVersionUi(manager);

      return this.customSuccessResponse(
        menu,
        null,
        HttpStatus.OK,
        'Menú eliminado exitosamente',
        'auth/menu',
      );
    } catch (error) {
      // El 428 del punto de autorización debe llegar intacto al filtro global.
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-54', 'Error eliminando menú');
    }
  }

  /**
   * Los menús forman parte del payload de runtime (breadcrumb/menú asociado),
   * por lo que cualquier alta/edición/baja debe invalidar el ETag global de UI.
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
