import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Brackets, Not, Repository } from 'typeorm';
import { Modulo } from 'database/entities/modulo.entity';
import { Funcionalidad } from 'database/entities/funcionalidad.entity';
import { Config } from 'database/entities/config.entity';
import { Catalogo } from 'database/entities/catalogos/catalogo.entity';
import { BaseService } from 'src/common';
import {
  CreateFuncionalidadDto,
  PaginationFuncionalidadDto,
  ReorderFuncionalidadDto,
  UpdateFuncionalidadDto,
} from '../dto';
import { AuthorizationExecutorService } from '../../usuarios/authorization-executor.service';

const PATH = 'config/funcionalidades';

@Injectable()
export class FuncionalidadesService extends BaseService {
  protected readonly logger = new Logger('FuncionalidadesService');

  constructor(
    @Inject('FUNCIONALIDAD_REPOSITORY')
    private readonly funcionalidadRepository: Repository<Funcionalidad>,

    @Inject('MODULO_REPOSITORY')
    private readonly moduloRepository: Repository<Modulo>,

    @Inject('CONFIG_REPOSITORY')
    private readonly configRepository: Repository<Config>,

    @Inject('CATALOGO_REPOSITORY')
    private readonly catalogoRepository: Repository<Catalogo>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  // AUT-117
  async create(createDto: CreateFuncionalidadDto) {
    try {
      const existente = await this.funcionalidadRepository.findOne({
        where: { codigo: createDto.codigo },
      });
      if (existente) {
        return this.customThrowError(
          '',
          'AUT-117-01',
          `Ya existe una funcionalidad de configuración con el código ${createDto.codigo}`,
        );
      }

      const modulo = await this.moduloRepository.findOne({
        where: { id: createDto.moduloId },
      });
      if (!modulo) {
        return this.customThrowError(
          '',
          'AUT-117-02',
          `Módulo de configuración con ID ${createDto.moduloId} no encontrado`,
        );
      }

      // Si el cliente no envía orden, se ubica al final del módulo. Un orden
      // explícito debe estar libre dentro de ese mismo módulo.
      const orden =
        createDto.orden ??
        (await this.obtenerSiguienteOrden(createDto.moduloId));
      const ordenOcupado = await this.funcionalidadRepository.findOne({
        where: { moduloId: createDto.moduloId, orden },
      });
      if (ordenOcupado) {
        return this.customThrowError(
          '',
          'AUT-117-03',
          `El orden ${orden} ya está ocupado por la funcionalidad ${ordenOcupado.codigo} en este módulo. Seleccione un orden disponible.`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const funcionalidad = this.funcionalidadRepository.create({
        ...createDto,
        orden,
        activo: createDto.activo ?? true,
      });
      const saved = await this.funcionalidadRepository.save(funcionalidad);

      return this.customSuccessResponse(
        saved,
        null,
        HttpStatus.CREATED,
        'Funcionalidad de configuración creada exitosamente',
        PATH,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-117',
        'Error al crear funcionalidad de configuración',
      );
    }
  }

  // AUT-118
  async findAll(paginationDto: PaginationFuncionalidadDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        activo,
        todos,
        moduloId,
      } = paginationDto;

      const qb = this.funcionalidadRepository
        .createQueryBuilder('f')
        .leftJoinAndSelect('f.modulo', 'modulo');

      if (busqueda) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('f.codigo LIKE :busqueda')
              .orWhere('f.nombre LIKE :busqueda')
              .orWhere('f.descripcion LIKE :busqueda');
          }),
          { busqueda: `%${busqueda}%` },
        );
      }

      if (activo !== undefined) {
        qb.andWhere('f.activo = :activo', { activo });
      }

      // Filtro del combo dependiente Módulo → Funcionalidad de la UI.
      if (moduloId) {
        qb.andWhere('f.moduloId = :moduloId', { moduloId });
      }

      qb.orderBy('f.orden', 'ASC').addOrderBy('f.nombre', 'ASC');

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
        'Funcionalidades de configuración listadas correctamente',
        PATH,
      );
    } catch (error) {
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-118',
        'Error listando funcionalidades de configuración',
      );
    }
  }

  // AUT-119
  async findOne(id: string) {
    try {
      const funcionalidad = await this.funcionalidadRepository.findOne({
        where: { id },
        relations: { modulo: true },
      });
      if (!funcionalidad) {
        return this.customThrowError(
          '',
          'AUT-119-01',
          `Funcionalidad de configuración con ID ${id} no encontrada`,
        );
      }

      return this.customSuccessResponse(
        funcionalidad,
        null,
        HttpStatus.OK,
        'Funcionalidad de configuración encontrada',
        PATH,
      );
    } catch (error) {
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-119',
        'Error obteniendo funcionalidad de configuración',
      );
    }
  }

  /**
   * Resuelve el módulo padre de una funcionalidad. Permite al frontend
   * preseleccionar el combo de Módulo cuando solo conoce `funcionalidadId`
   * (por ejemplo, al editar un parámetro `Config`).
   */
  // AUT-120
  async findModuloByFuncionalidad(funcionalidadId: string) {
    try {
      const funcionalidad = await this.funcionalidadRepository.findOne({
        where: { id: funcionalidadId },
        relations: { modulo: true },
      });
      if (!funcionalidad || !funcionalidad.modulo) {
        throw new NotFoundException(
          `Funcionalidad de configuración con ID ${funcionalidadId} no encontrada`,
        );
      }

      const { modulo } = funcionalidad;
      return this.customSuccessResponse(
        {
          funcionalidadId: funcionalidad.id,
          moduloId: funcionalidad.moduloId,
          modulo: {
            id: modulo.id,
            codigo: modulo.codigo,
            nombre: modulo.nombre,
            activo: modulo.activo,
          },
        },
        null,
        HttpStatus.OK,
        'Módulo obtenido correctamente a partir de la funcionalidad',
        PATH,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(
        error,
        'AUT-120',
        'Error obteniendo el módulo de la funcionalidad',
      );
    }
  }

  // AUT-121
  async update(id: string, updateDto: UpdateFuncionalidadDto) {
    try {
      const funcionalidad = await this.funcionalidadRepository.findOne({
        where: { id },
      });
      if (!funcionalidad) {
        return this.customThrowError(
          '',
          'AUT-121-01',
          `Funcionalidad de configuración con ID ${id} no encontrada`,
        );
      }

      if (updateDto.codigo && updateDto.codigo !== funcionalidad.codigo) {
        const duplicado = await this.funcionalidadRepository.findOne({
          where: { codigo: updateDto.codigo, id: Not(id) },
        });
        if (duplicado) {
          return this.customThrowError(
            '',
            'AUT-121-02',
            `Ya existe otra funcionalidad de configuración con el código ${updateDto.codigo}`,
          );
        }
      }

      if (
        updateDto.moduloId &&
        updateDto.moduloId !== funcionalidad.moduloId
      ) {
        const modulo = await this.moduloRepository.findOne({
          where: { id: updateDto.moduloId },
        });
        if (!modulo) {
          return this.customThrowError(
            '',
            'AUT-121-03',
            `Módulo de configuración con ID ${updateDto.moduloId} no encontrado`,
          );
        }
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      Object.assign(funcionalidad, updateDto);
      const saved = await this.funcionalidadRepository.save(funcionalidad);

      return this.customSuccessResponse(
        saved,
        null,
        HttpStatus.OK,
        'Funcionalidad de configuración actualizada exitosamente',
        PATH,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-121',
        'Error actualizando funcionalidad de configuración',
      );
    }
  }

  /**
   * Reordena una funcionalidad dentro de su módulo. Desplaza a los hermanos
   * (mismo `moduloId`, incluidos los inactivos) en una sola transacción para
   * no duplicar `orden` en el listado.
   */
  // AUT-124
  async reorder(reorderDto: ReorderFuncionalidadDto) {
    try {
      const { id } = reorderDto;
      let { nuevoOrden } = reorderDto;

      const funcionalidad = await this.funcionalidadRepository.findOne({
        where: { id },
      });
      if (!funcionalidad) {
        return this.customThrowError(
          '',
          'AUT-124-01',
          `Funcionalidad de configuración con ID ${id} no encontrada`,
        );
      }

      // Coherente con create(): 0 se trata como primera posición (1).
      if (nuevoOrden === 0) {
        nuevoOrden = 1;
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de abrir
      // la transacción que escribe en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      const actualizado = await this.funcionalidadRepository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(Funcionalidad);
          const funcionalidadLocked = await repo.findOne({
            where: { id },
            lock: { mode: 'pessimistic_write' },
          });
          if (!funcionalidadLocked) {
            throw {
              statusCode: HttpStatus.BAD_REQUEST,
              success: false,
              message: `Funcionalidad de configuración con ID ${id} no encontrada`,
            };
          }

          const ordenActual = funcionalidadLocked.orden;
          const moduloId = funcionalidadLocked.moduloId;

          const rawMax = await repo
            .createQueryBuilder('f')
            .select('MAX(f.orden)', 'max')
            .where('f.moduloId = :moduloId', { moduloId })
            .getRawOne<{ max: number | null }>();
          const maxOrden = Number(rawMax?.max) || ordenActual;
          if (nuevoOrden > maxOrden) {
            nuevoOrden = maxOrden;
          }

          if (nuevoOrden === ordenActual) {
            return funcionalidadLocked;
          }

          const shiftQb = repo
            .createQueryBuilder()
            .update(Funcionalidad)
            .where('id != :id', { id })
            .andWhere('moduloId = :moduloId', { moduloId })
            .andWhere('deleted_at IS NULL');

          if (nuevoOrden < ordenActual) {
            // Sube (ej. 5 → 2): +1 a los que están entre 2 y 4.
            shiftQb
              .set({ orden: () => 'orden + 1' })
              .andWhere('orden >= :nuevoOrden AND orden < :ordenActual', {
                nuevoOrden,
                ordenActual,
              });
          } else {
            // Baja (ej. 2 → 5): -1 a los que están entre 3 y 5.
            shiftQb
              .set({ orden: () => 'orden - 1' })
              .andWhere('orden > :ordenActual AND orden <= :nuevoOrden', {
                nuevoOrden,
                ordenActual,
              });
          }

          await shiftQb.execute();

          funcionalidadLocked.orden = nuevoOrden;
          return repo.save(funcionalidadLocked);
        },
      );

      return this.customSuccessResponse(
        actualizado,
        null,
        HttpStatus.OK,
        'Funcionalidad de configuración reordenada exitosamente',
        PATH,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-124',
        'Error al reordenar funcionalidad de configuración',
      );
    }
  }

  /** Siguiente posición libre al final de las funcionalidades de un módulo. */
  private async obtenerSiguienteOrden(moduloId: string): Promise<number> {
    const rawMax = await this.funcionalidadRepository
      .createQueryBuilder('f')
      .select('MAX(f.orden)', 'max')
      .where('f.moduloId = :moduloId', { moduloId })
      .getRawOne<{ max: number | null }>();

    return (Number(rawMax?.max) || 0) + 1;
  }

  // AUT-122
  async remove(id: string) {
    try {
      const funcionalidad = await this.funcionalidadRepository.findOne({
        where: { id },
      });
      if (!funcionalidad) {
        return this.customThrowError(
          '',
          'AUT-122-01',
          `Funcionalidad de configuración con ID ${id} no encontrada`,
        );
      }

      const configsActivos = await this.configRepository.count({
        where: { funcionalidadId: id, activo: true },
      });
      if (configsActivos > 0) {
        return this.customThrowError(
          '',
          'AUT-122-02',
          `No se puede eliminar la funcionalidad ${funcionalidad.codigo}: tiene ${configsActivos} parámetro(s) activo(s) asociado(s). Desactívelos o reasígnelos primero.`,
        );
      }

      const catalogos = await this.catalogoRepository.count({
        where: { funcionalidadId: id },
      });
      if (catalogos > 0) {
        return this.customThrowError(
          '',
          'AUT-122-03',
          `No se puede eliminar la funcionalidad ${funcionalidad.codigo}: tiene ${catalogos} catálogo(s) asociado(s). Desactívelos o reasígnelos primero.`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      // El borrado y la compactación de órdenes del módulo se hacen en una
      // sola transacción para que no quede un hueco si algo falla.
      await this.funcionalidadRepository.manager.transaction(async (manager) => {
        const repo = manager.getRepository(Funcionalidad);
        const funcionalidadLocked = await repo.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!funcionalidadLocked) {
          throw {
            statusCode: HttpStatus.BAD_REQUEST,
            success: false,
            message: `Funcionalidad de configuración con ID ${id} no encontrada`,
          };
        }

        const ordenEliminado = funcionalidadLocked.orden;
        const moduloId = funcionalidadLocked.moduloId;

        await repo.update({ id }, { activo: false });
        await repo.softDelete({ id });

        // Las funcionalidades posteriores del mismo módulo bajan una posición.
        await repo
          .createQueryBuilder()
          .update(Funcionalidad)
          .set({ orden: () => 'orden - 1' })
          .where('moduloId = :moduloId', { moduloId })
          .andWhere('orden > :orden', { orden: ordenEliminado })
          .andWhere('deleted_at IS NULL')
          .execute();
      });

      return this.customSuccessResponse(
        funcionalidad,
        null,
        HttpStatus.OK,
        'Funcionalidad de configuración eliminada exitosamente',
        PATH,
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (this.esErrorDeNegocio(error)) throw error;
      this.customThrowError(
        error,
        'AUT-122',
        'Error eliminando funcionalidad de configuración',
      );
    }
  }

  private esErrorDeNegocio(error: unknown): boolean {
    return (
      !!error &&
      typeof error === 'object' &&
      !!(error as { statusCode?: number }).statusCode &&
      (error as { success?: boolean }).success === false
    );
  }
}