import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { PermisoRol } from 'database/entities/permisos/permiso-rol.entity';
import { UiVersionConfig } from 'database/entities/ui/ui-version-config.entity';
import { Permiso } from 'database/entities/permisos/permiso.entity';
import { BaseService } from 'src/common';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CreatePermisoRolDto, MatrizPermisoRolDto } from './dto';
import { AuthorizationExecutorService } from '../usuarios/authorization-executor.service';

@Injectable()
export class PermisoRolService extends BaseService {
  constructor(
    @Inject('PERMISO_ROL_REPOSITORY')
    private readonly permisoRolRepository: Repository<PermisoRol>,
    @Inject('PERMISO_REPOSITORY')
    private readonly permisoRepository: Repository<Permiso>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  protected readonly logger = new Logger('PermisoRolService');

  // AUT-95
  async create(createDto: CreatePermisoRolDto) {
    try {
      const existente = await this.permisoRolRepository.findOneBy({
        rolId: createDto.rolId,
        permisoId: createDto.permisoId,
      });
      if (existente) {
        return this.customThrowError(
          null,
          'AUT-95-01',
          'El permiso ya se encuentra asignado a este rol',
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const permisoRol = this.permisoRolRepository.create(createDto);
      const saved = await this.permisoRolRepository.save(permisoRol);
      await this.incrementarVersionUi(this.permisoRolRepository.manager);
      return this.customSuccessResponse(
        saved,
        null,
        HttpStatus.CREATED,
        'Permiso asignado al rol exitosamente',
        'auth/permisos/rol',
      );
    } catch (error) {
      // El 428 del punto de autorización debe llegar intacto al filtro
      // global (patrón de usuarios.service.ts): no se reenvuelve.
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-95', 'Error al asignar permiso al rol');
    }
  }

  // AUT-96
  async findAll(paginationDto: PaginationDto) {
    try {
      const { page, limit, busqueda, todos } = paginationDto;

      if (todos) {
        const [data, total] = await this.permisoRolRepository.findAndCount({
          where: busqueda ? { rolId: busqueda } : {},
          relations: { permiso: true },
        });
        return this.customSuccessResponse(
          data,
          { total, page: 1, limit: total },
          HttpStatus.OK,
          'Permisos del rol listados correctamente',
          'auth/permisos/rol',
        );
      }

      const [data, total] = await this.permisoRolRepository.findAndCount({
        where: busqueda ? { rolId: busqueda } : {},
        relations: { permiso: true },
        skip: (page - 1) * limit,
        take: limit,
      });

      return this.customSuccessResponse(
        data,
        { total, page, limit },
        HttpStatus.OK,
        'Permisos del rol listados correctamente',
        'auth/permisos/rol',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-96', 'Error al listar permisos del rol');
    }
  }

  // AUT-99
  // Devuelve TODOS los permisos (paginados/filtrados) marcando cuáles tiene asignados el rol
  async getMatrizByRol(dto: MatrizPermisoRolDto) {
    try {
      const { rolId, page, limit, modulo, accion, codigo, todos, asignado } = dto;

      const qb = this.permisoRepository
        .createQueryBuilder('permiso')
        .orderBy('permiso.modulo', 'ASC')
        .addOrderBy('permiso.accion', 'ASC');

      if (codigo) {
        qb.andWhere('permiso.codigo LIKE :codigo', { codigo: `%${codigo}%` });
      }

      if (modulo) {
        qb.andWhere(
          '(permiso.modulo LIKE :modulo OR permiso.descripcion LIKE :modulo)',
          { modulo: `%${modulo}%` },
        );
      }

      if (accion) {
        qb.andWhere(
          '(permiso.accion LIKE :accion OR permiso.descripcion LIKE :accion)',
          { accion: `%${accion}%` },
        );
      }

      // Filtro por estado de asignación: se aplica en SQL (LEFT JOIN a Permiso_Rol)
      // ANTES del skip/take, para que total y paginación sean coherentes con el filtro.
      // Clave primaria compuesta (rolId, permisoId) => a lo sumo 1 fila por permiso,
      // por lo que el join no duplica registros.
      if (asignado !== undefined) {
        qb.leftJoin(
          'permiso.permisosRol',
          'prFiltro',
          'prFiltro.rolId = :rolIdFiltro',
          { rolIdFiltro: rolId },
        );

        if (asignado) {
          qb.andWhere('prFiltro.permisoId IS NOT NULL');
        } else {
          qb.andWhere('prFiltro.permisoId IS NULL');
        }
      }

      if (!todos) {
        qb.skip((page - 1) * limit).take(limit);
      }

      const [permisos, total] = await qb.getManyAndCount();

      // Permisos actualmente asignados al rol
      const asignados = await this.permisoRolRepository.find({
        where: { rolId },
        select: { permisoId: true },
      });
      const asignadosSet = new Set(asignados.map((a) => a.permisoId));

      const data = permisos.map((permiso) => ({
        ...permiso,
        asignado: asignadosSet.has(permiso.id),
      }));

      return this.customSuccessResponse(
        data,
        todos
          ? { total, page: 1, limit: total }
          : { total, page, limit },
        HttpStatus.OK,
        'Matriz de permisos del rol generada correctamente',
        'auth/permisos/rol/matriz',
      );
    } catch (error) {
      this.customThrowError(
        error,
        'AUT-99',
        'Error al generar la matriz de permisos del rol',
      );
    }
  }

  // AUT-97
  async findOne(rolId: string, permisoId: string) {
    try {
      const permisoRol = await this.permisoRolRepository.findOne({
        where: { rolId, permisoId },
        relations: { permiso: true },
      });
      if (!permisoRol) {
        return this.customThrowError(
          null,
          'AUT-97-01',
          'No existe la asignación de permiso para el rol indicado',
        );
      }
      return this.customSuccessResponse(
        permisoRol,
        null,
        HttpStatus.OK,
        'Asignación encontrada',
        'auth/permisos/rol',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-97', 'Error al buscar la asignación');
    }
  }

  // AUT-98
  async remove(rolId: string, permisoId: string) {
    try {
      const permisoRol = await this.permisoRolRepository.findOneBy({
        rolId,
        permisoId,
      });
      if (!permisoRol) {
        return this.customThrowError(
          null,
          'AUT-98-01',
          'No existe la asignación de permiso para el rol indicado',
        );
      }
      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.permisoRolRepository.delete({ rolId, permisoId });
      await this.incrementarVersionUi(this.permisoRolRepository.manager);
      return this.customSuccessResponse(
        null,
        null,
        HttpStatus.OK,
        'Permiso retirado del rol exitosamente',
        'auth/permisos/rol',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-98', 'Error al retirar permiso del rol');
    }
  }

  /**
   * Verifica si un rol tiene autorización (autoriza = true) para un permiso específico.
   * @param rolId UUID del rol a verificar
   * @param permisoId UUID del permiso a verificar
   * @returns true si el rol tiene autoriza=true para el permiso, false en caso contrario
   */
  async tieneAutorizacion(rolId: string, permisoId: string): Promise<boolean> {
    try {
      const permisoRol = await this.permisoRolRepository.findOneBy({
        rolId,
        permisoId,
      });
      return permisoRol?.autoriza === true;
    } catch (error) {
      this.logger.error(
        `Error al verificar autorización del rol ${rolId} para el permiso ${permisoId}`,
        error,
      );
      return false;
    }
  }

  /** Cada cambio de permisos de un rol invalida el ETag global de UI. */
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
