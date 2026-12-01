import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Brackets, Repository } from 'typeorm';
import { Catalogo } from 'database/entities/catalogos/catalogo.entity';
import { CatalogoOpciones } from 'database/entities/catalogos/catalogo-opciones.entity';
import { ConfigGeneral } from 'database/entities/configuracion/config-general.entity';
import { BaseService } from 'src/common';
import { AuthorizationExecutorService } from 'src/auth/usuarios/authorization-executor.service';
import {
  CreateCatalogoOpcionDto,
  PaginationCatalogoOpcionDto,
  UpdateCatalogoOpcionDto,
} from '../dto';
import {
  CATALOGO_ERROR_CODES,
  traducirErrorSql,
} from '../utils/catalogo.util';

const PATH = 'catalogos';

@Injectable()
export class CatalogoOpcionesService extends BaseService {
  protected readonly logger = new Logger(CatalogoOpcionesService.name);

  constructor(
    @Inject('CATALOGO_OPCIONES_REPOSITORY')
    private readonly opcionRepository: Repository<CatalogoOpciones>,

    @Inject('CATALOGO_REPOSITORY')
    private readonly catalogoRepository: Repository<Catalogo>,

    @Inject('CONFIG_GENERAL_REPOSITORY')
    private readonly configGeneralRepository: Repository<ConfigGeneral>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  /**
   * GET /catalogos/:catalogoId/opciones
   *
   * Restricción C: devuelve las opciones activas y, en modo edición
   * (`incluirOpcionId`), también la opción actualmente asignada aunque esté
   * inactiva, para no perder el vínculo al editar.
   */
  async findByCatalogo(
    catalogoId: string,
    paginationDto: PaginationCatalogoOpcionDto,
  ) {
    try {
      const catalogo = await this.obtenerCatalogo(catalogoId);

      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        activo,
        opcionPadreId,
        incluirOpcionId,
      } = paginationDto;

      const qb = this.opcionRepository
        .createQueryBuilder('o')
        .leftJoinAndSelect('o.opcionPadre', 'opcionPadre')
        .where('o.catalogoId = :catalogoId', { catalogoId: catalogo.id });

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

      if (activo !== undefined) {
        qb.andWhere('o.activo = :activo', { activo });
      }

      if (incluirOpcionId) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('o.activo = :activoVigente', { activoVigente: true })
              .orWhere('o.id = :incluirOpcionId', { incluirOpcionId });
          }),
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
        data,
        metadata,
        HttpStatus.OK,
        'Opciones del catálogo listadas correctamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-10', 'Error listando opciones del catálogo');
    }
  }

  /** POST /catalogos/:catalogoId/opciones */
  async create(catalogoId: string, createDto: CreateCatalogoOpcionDto) {
    try {
      const catalogo = await this.obtenerCatalogo(catalogoId);
      await this.validarOpcionPadre(catalogo, createDto.opcionPadreId, true);

      const duplicado = await this.opcionRepository.findOne({
        where: { catalogoId: catalogo.id, codigo: createDto.codigo },
      });
      if (duplicado) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
          `Ya existe una opción con el código ${createDto.codigo} en el catálogo ${catalogo.codigo}`,
        );
      }

      const orden =
        createDto.orden ?? (await this.obtenerSiguienteOrden(catalogo.id));

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const saved = await this.opcionRepository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(CatalogoOpciones);

          // Restricción E: exclusividad de porDefecto por rama.
          if (createDto.porDefecto === true) {
            await this.desmarcarHermanas(
              repo,
              catalogo.id,
              createDto.opcionPadreId ?? null,
            );
          }

          return repo.save(
            repo.create({
              ...createDto,
              catalogoId: catalogo.id,
              opcionPadreId: createDto.opcionPadreId ?? null,
              orden,
              porDefecto: createDto.porDefecto ?? false,
              activo: createDto.activo ?? true,
            }),
          );
        },
      );

      return this.customSuccessResponse(
        saved,
        null,
        HttpStatus.CREATED,
        'Opción de catálogo creada exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-11', 'Error al crear opción de catálogo');
    }
  }

  /** PATCH /catalogos/:catalogoId/opciones/:opcionId */
  async update(
    catalogoId: string,
    opcionId: string,
    updateDto: UpdateCatalogoOpcionDto,
  ) {
    try {
      const catalogo = await this.obtenerCatalogo(catalogoId);
      const opcion = await this.obtenerOpcion(catalogo.id, opcionId);

      if (updateDto.codigo && updateDto.codigo !== opcion.codigo) {
        const duplicado = await this.opcionRepository.findOne({
          where: {
            catalogoId: catalogo.id,
            codigo: updateDto.codigo,
            id: opcionId,
          },
        });
        if (duplicado) {
          return this.errorCodigo(
            CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
            `Ya existe otra opción con el código ${updateDto.codigo} en el catálogo ${catalogo.codigo}`,
          );
        }
      }

      const cambiaPadre =
        updateDto.opcionPadreId !== undefined &&
        (updateDto.opcionPadreId ?? null) !== (opcion.opcionPadreId ?? null);

      if (cambiaPadre) {
        // Al cambiar de padre se exige una opción padre activa.
        await this.validarOpcionPadre(
          catalogo,
          updateDto.opcionPadreId,
          true,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const guardada = await this.opcionRepository.manager.transaction(
        async (manager) => {
          const repo = manager.getRepository(CatalogoOpciones);

          const padreFinal =
            updateDto.opcionPadreId !== undefined
              ? (updateDto.opcionPadreId ?? null)
              : (opcion.opcionPadreId ?? null);
          const porDefectoFinal =
            updateDto.porDefecto !== undefined
              ? updateDto.porDefecto
              : opcion.porDefecto;

          if (porDefectoFinal === true) {
            await this.desmarcarHermanas(repo, catalogo.id, padreFinal, opcionId);
          }

          Object.assign(opcion, updateDto, {
            opcionPadreId: padreFinal,
            porDefecto: porDefectoFinal,
          });

          return repo.save(opcion);
        },
      );

      return this.customSuccessResponse(
        guardada,
        null,
        HttpStatus.OK,
        'Opción de catálogo actualizada exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-12', 'Error actualizando opción de catálogo');
    }
  }

  /** DELETE /catalogos/:catalogoId/opciones/:opcionId */
  async remove(catalogoId: string, opcionId: string) {
    try {
      const catalogo = await this.obtenerCatalogo(catalogoId);
      const opcion = await this.obtenerOpcion(catalogo.id, opcionId);

      // Restricción D: integridad jerárquica.
      const hijas = await this.opcionRepository.count({
        where: { opcionPadreId: opcionId },
      });
      if (hijas > 0) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.DEPENDENCIAS,
          `No se puede eliminar la opción ${opcion.codigo}: tiene ${hijas} opción(es) hija(s). Elimínelas primero o desactívela.`,
        );
      }

      // Restricción D: integridad histórica transaccional.
      const referencias = await this.configGeneralRepository.count({
        where: [
          { codigoCasaCentral: opcion.id },
          { pais: opcion.id },
          { monedaPrincipal: opcion.id },
        ],
      });
      if (referencias > 0) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.DEPENDENCIAS,
          `No se puede eliminar la opción ${opcion.codigo}: está referenciada por la configuración general. Use el cambio de estado activo = false para conservar el histórico.`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.opcionRepository.update({ id: opcionId }, { activo: false });
      await this.opcionRepository.softDelete({ id: opcionId });

      return this.customSuccessResponse(
        opcion,
        null,
        HttpStatus.OK,
        'Opción de catálogo eliminada exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'CAT-13', 'Error eliminando opción de catálogo');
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

  private async obtenerOpcion(
    catalogoId: string,
    opcionId: string,
  ): Promise<CatalogoOpciones> {
    const opcion = await this.opcionRepository.findOne({
      where: { id: opcionId, catalogoId },
    });
    if (!opcion) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.NO_ENCONTRADO,
        `Opción con ID ${opcionId} no encontrada en el catálogo indicado`,
      );
    }
    return opcion;
  }

  /**
   * Restricción A: consistencia cruzada `opcionPadreId` ↔ `catalogoPadreId`.
   * `exigirPadreActivo` se usa al crear o al mover una opción; en una edición
   * que conserva el padre actual se permite que esté inactivo (Restricción C).
   */
  private async validarOpcionPadre(
    catalogo: Catalogo,
    opcionPadreId: string | null | undefined,
    exigirPadreActivo: boolean,
  ): Promise<void> {
    const padreId = opcionPadreId ?? null;

    if (!catalogo.catalogoPadreId) {
      if (padreId) {
        return this.errorCodigo(
          CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
          `El catálogo ${catalogo.codigo} es raíz (sin catálogo padre) y no admite una opción padre.`,
        );
      }
      return;
    }

    if (!padreId) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
        `Debe seleccionar una opción padre válida para el catálogo hijo ${catalogo.codigo}.`,
      );
    }

    const padre = await this.opcionRepository.findOne({
      where: { id: padreId },
    });

    if (!padre || padre.catalogoId !== catalogo.catalogoPadreId) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
        'La opción padre seleccionada no existe o no pertenece al catálogo padre correspondiente.',
      );
    }

    if (exigirPadreActivo && !padre.activo) {
      return this.errorCodigo(
        CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
        'La opción padre seleccionada está inactiva. Seleccione una opción padre activa.',
      );
    }
  }

  /** Desmarca las hermanas de la misma rama `(catalogoId, opcionPadreId)`. */
  private async desmarcarHermanas(
    repo: Repository<CatalogoOpciones>,
    catalogoId: string,
    opcionPadreId: string | null,
    exceptoId?: string,
  ): Promise<void> {
    const qb = repo
      .createQueryBuilder()
      .update(CatalogoOpciones)
      .set({ porDefecto: false })
      .where('catalogoId = :catalogoId', { catalogoId })
      .andWhere('deleted_at IS NULL');

    if (opcionPadreId) {
      qb.andWhere('opcionPadreId = :opcionPadreId', { opcionPadreId });
    } else {
      qb.andWhere('opcionPadreId IS NULL');
    }

    if (exceptoId) {
      qb.andWhere('id <> :exceptoId', { exceptoId });
    }

    await qb.execute();
  }

  private async obtenerSiguienteOrden(catalogoId: string): Promise<number> {
    const rawMax = await this.opcionRepository
      .createQueryBuilder('o')
      .select('MAX(o.orden)', 'max')
      .where('o.catalogoId = :catalogoId', { catalogoId })
      .getRawOne<{ max: number | null }>();

    return (Number(rawMax?.max) || 0) + 1;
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