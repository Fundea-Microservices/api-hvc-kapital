import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Brackets, Not, Repository } from 'typeorm';
import { Catalogo } from 'database/entities/catalogos/catalogo.entity';
import { CatalogoOpciones } from 'database/entities/catalogos/catalogo-opciones.entity';
import { Funcionalidad } from 'database/entities/funcionalidad.entity';
import { BaseService } from 'src/common';
import { AuthorizationExecutorService } from 'src/auth/usuarios/authorization-executor.service';
import {
  CreateCatalogoDto,
  PaginationCatalogoDto,
  PaginationCatalogoOpcionDto,
  UpdateCatalogoDto,
} from './dto';
import {
  CATALOGO_ERROR_CODES,
  traducirErrorSql,
} from './utils/catalogo.util';

const PATH = 'catalogos';
const RELACIONES_CATALOGO = ['funcionalidad', 'catalogoPadre'];

@Injectable()
export class CatalogosService extends BaseService {
  protected readonly logger = new Logger(CatalogosService.name);

  constructor(
    @Inject('CATALOGO_REPOSITORY')
    private readonly catalogoRepository: Repository<Catalogo>,

    @Inject('CATALOGO_OPCIONES_REPOSITORY')
    private readonly opcionRepository: Repository<CatalogoOpciones>,

    @Inject('FUNCIONALIDAD_REPOSITORY')
    private readonly funcionalidadRepository: Repository<Funcionalidad>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  /** POST /catalogos */
  async create(createDto: CreateCatalogoDto) {
    try {
      await this.obtenerFuncionalidad(createDto.funcionalidadId);

      const duplicado = await this.catalogoRepository.findOne({
        where: { codigo: createDto.codigo },
      });
      if (duplicado) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
          `Ya existe un catálogo con el código ${createDto.codigo}`,
        );
      }

      if (createDto.catalogoPadreId) {
        await this.validarCatalogoPadre(createDto.catalogoPadreId, null);
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const saved = await this.catalogoRepository.save(
        this.catalogoRepository.create({
          ...createDto,
          catalogoPadreId: createDto.catalogoPadreId ?? null,
          activo: createDto.activo ?? true,
        }),
      );

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(saved.id),
        null,
        HttpStatus.CREATED,
        'Catálogo creado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-01', 'Error al crear catálogo');
    }
  }

  /** GET /catalogos */
  async findAll(paginationDto: PaginationCatalogoDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        activo,
        funcionalidadId,
        moduloId,
        catalogoPadreId,
        raiz,
      } = paginationDto;

      const qb = this.catalogoRepository
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.funcionalidad', 'funcionalidad')
        .leftJoinAndSelect('funcionalidad.modulo', 'modulo')
        .leftJoinAndSelect('c.catalogoPadre', 'catalogoPadre');

      if (busqueda) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('c.codigo LIKE :busqueda')
              .orWhere('c.nombre LIKE :busqueda')
              .orWhere('c.descripcion LIKE :busqueda');
          }),
          { busqueda: `%${busqueda}%` },
        );
      }

      if (activo !== undefined) {
        qb.andWhere('c.activo = :activo', { activo });
      }

      if (funcionalidadId) {
        qb.andWhere('c.funcionalidadId = :funcionalidadId', {
          funcionalidadId,
        });
      }

      if (moduloId) {
        qb.andWhere('funcionalidad.moduloId = :moduloId', { moduloId });
      }

      if (catalogoPadreId) {
        qb.andWhere('c.catalogoPadreId = :catalogoPadreId', {
          catalogoPadreId,
        });
      } else if (raiz === true) {
        qb.andWhere('c.catalogoPadreId IS NULL');
      }

      qb.orderBy('c.nombre', 'ASC').addOrderBy('c.codigo', 'ASC');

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
        'Catálogos listados correctamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-02', 'Error listando catálogos');
    }
  }

  /** GET /catalogos/:id */
  async findOne(id: string) {
    try {
      await this.obtenerCatalogo(id);

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(id),
        null,
        HttpStatus.OK,
        'Catálogo encontrado',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-03', 'Error obteniendo catálogo');
    }
  }

  /** PATCH /catalogos/:id */
  async update(id: string, updateDto: UpdateCatalogoDto) {
    try {
      const catalogo = await this.obtenerCatalogo(id);

      if (updateDto.codigo && updateDto.codigo !== catalogo.codigo) {
        const duplicado = await this.catalogoRepository.findOne({
          where: { codigo: updateDto.codigo, id: Not(id) },
        });
        if (duplicado) {
          return this.errorCodigo(
            CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
            `Ya existe otro catálogo con el código ${updateDto.codigo}`,
          );
        }
      }

      if (
        updateDto.funcionalidadId &&
        updateDto.funcionalidadId !== catalogo.funcionalidadId
      ) {
        await this.obtenerFuncionalidad(updateDto.funcionalidadId);
      }

      if (updateDto.catalogoPadreId !== undefined) {
        const nuevoPadre = updateDto.catalogoPadreId ?? null;
        const actualPadre = catalogo.catalogoPadreId ?? null;

        if (nuevoPadre !== actualPadre) {
          if (nuevoPadre) {
            await this.validarCatalogoPadre(nuevoPadre, id);
          }

          // Restricción B: no se mueve un catálogo que ya tiene opciones.
          const opciones = await this.opcionRepository.count({
            where: { catalogoId: id },
          });
          if (opciones > 0) {
            return this.errorCodigo(
              CATALOGO_ERROR_CODES.CAMBIO_PADRE_CON_OPCIONES,
              `No es posible modificar el catálogo padre de ${catalogo.codigo}: tiene ${opciones} opción(es) registrada(s). Elimine o depure primero sus opciones.`,
            );
          }
        }
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      Object.assign(catalogo, updateDto);
      if (updateDto.catalogoPadreId === null) {
        catalogo.catalogoPadreId = null;
      }
      await this.catalogoRepository.save(catalogo);

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(id),
        null,
        HttpStatus.OK,
        'Catálogo actualizado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-04', 'Error actualizando catálogo');
    }
  }

  /** DELETE /catalogos/:id */
  async remove(id: string) {
    try {
      const catalogo = await this.obtenerCatalogo(id);

      // Restricción D: sin catálogos hijos ni opciones dependientes.
      const hijos = await this.catalogoRepository.count({
        where: { catalogoPadreId: id },
      });
      if (hijos > 0) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.DEPENDENCIAS,
          `No se puede eliminar el catálogo ${catalogo.codigo}: tiene ${hijos} catálogo(s) hijo(s). Elimínelos o reasígnelos primero.`,
        );
      }

      const opciones = await this.opcionRepository.count({
        where: { catalogoId: id },
      });
      if (opciones > 0) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.DEPENDENCIAS,
          `No se puede eliminar el catálogo ${catalogo.codigo}: tiene ${opciones} opción(es). Use el cambio de estado activo = false para conservar el histórico.`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.catalogoRepository.update({ id }, { activo: false });
      await this.catalogoRepository.softDelete({ id });

      return this.customSuccessResponse(
        catalogo,
        null,
        HttpStatus.OK,
        'Catálogo eliminado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-05', 'Error eliminando catálogo');
    }
  }

  /** GET /catalogos/codigo/:codigo/opciones (solo opciones activas). */
  async findOpcionesPorCodigo(
    codigo: string,
    paginationDto: PaginationCatalogoOpcionDto,
  ) {
    try {
      const catalogo = await this.catalogoRepository.findOne({
        where: { codigo: codigo.toUpperCase(), activo: true },
      });
      if (!catalogo) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.NO_ENCONTRADO,
          `No existe un catálogo activo con el código ${codigo}`,
        );
      }

      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        opcionPadreId,
      } = paginationDto;

      const qb = this.opcionRepository
        .createQueryBuilder('o')
        .where('o.catalogoId = :catalogoId', { catalogoId: catalogo.id })
        .andWhere('o.activo = :activo', { activo: true });

      if (busqueda) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('o.codigo LIKE :busqueda')
              .orWhere('o.nombre LIKE :busqueda');
          }),
          { busqueda: `%${busqueda}%` },
        );
      }

      if (opcionPadreId) {
        qb.andWhere('o.opcionPadreId = :opcionPadreId', { opcionPadreId });
      }

      qb.orderBy('o.orden', 'ASC').addOrderBy('o.nombre', 'ASC');

      if (!todos) {
        qb.skip((page - 1) * limit).take(limit);
      }

      const [data, total] = await qb.getManyAndCount();

      const metadata = todos
        ? { total, page: 1, limit: total }
        : { total, page, limit };

      return this.customSuccessResponse(
        { catalogo, opciones: data },
        metadata,
        HttpStatus.OK,
        'Opciones del catálogo listadas correctamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(
        error,
        'CAT-06',
        'Error listando opciones por código de catálogo',
      );
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private async obtenerCatalogo(id: string): Promise<Catalogo> {
    const catalogo = await this.catalogoRepository.findOne({ where: { id } });
    if (!catalogo) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.NO_ENCONTRADO,
        `Catálogo con ID ${id} no encontrado`,
      );
    }
    return catalogo;
  }

  private async obtenerConRelaciones(id: string): Promise<Catalogo> {
    return this.catalogoRepository.findOne({
      where: { id },
      relations: RELACIONES_CATALOGO,
    }) as Promise<Catalogo>;
  }

  private async obtenerFuncionalidad(id: string): Promise<Funcionalidad> {
    const funcionalidad = await this.funcionalidadRepository.findOne({
      where: { id },
    });
    if (!funcionalidad) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.NO_ENCONTRADO,
        `Funcionalidad con ID ${id} no encontrada`,
      );
    }
    return funcionalidad;
  }

  /**
   * Valida el catálogo padre de una creación/edición: debe existir y no puede
   * ser el propio catálogo ni uno de sus descendientes (prevención de ciclos).
   */
  private async validarCatalogoPadre(
    catalogoPadreId: string,
    catalogoId: string | null,
  ): Promise<void> {
    if (catalogoId && catalogoPadreId === catalogoId) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.JERARQUIA_CATALOGO,
        'Un catálogo no puede ser padre de sí mismo',
      );
    }

    const padre = await this.catalogoRepository.findOne({
      where: { id: catalogoPadreId },
    });
    if (!padre) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.JERARQUIA_CATALOGO,
        `El catálogo padre ${catalogoPadreId} no existe`,
      );
    }

    if (!catalogoId) return;

    // Recorre la ascendencia del nuevo padre: si aparece el catálogo editado,
    // el movimiento crearía un ciclo.
    let actual: string | null = padre.catalogoPadreId ?? null;
    let profundidad = 0;

    while (actual && profundidad < 50) {
      if (actual === catalogoId) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.JERARQUIA_CATALOGO,
          'El catálogo padre seleccionado es descendiente del catálogo que se intenta editar (ciclo jerárquico).',
        );
      }
      const ancestro: Catalogo | null = await this.catalogoRepository.findOne({
        where: { id: actual },
      });
      actual = ancestro?.catalogoPadreId ?? null;
      profundidad += 1;
    }
  }

  private errorCodigo(codigo: string, mensaje: string): never {
    throw {
      statusCode: HttpStatus.BAD_REQUEST,
      success: false,
      message: `(${codigo}) ${mensaje}`,
    };
  }

  private relanzar(error: unknown, codigo: string, mensaje: string): never {
    const traducido = traducirErrorSql(error);
    if (traducido) throw traducido;

    if (
      error instanceof HttpException ||
      (!!error &&
        typeof error === 'object' &&
        !!(error as { statusCode?: number }).statusCode &&
        (error as { success?: boolean }).success === false)
    ) {
      throw error;
    }

    this.customThrowError(error, codigo, mensaje);
  }
}