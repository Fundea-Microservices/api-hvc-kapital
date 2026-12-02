import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Brackets, Repository } from 'typeorm';
import { PuestoOrganizacional } from 'database/entities/configuracion/puesto-organizacional.entity';
import { CatalogoOpciones } from 'database/entities/catalogos/catalogo-opciones.entity';
import { BaseService } from 'src/common';
import { AuthorizationExecutorService } from 'src/auth/usuarios/authorization-executor.service';
import {
  CreatePuestoOrganizacionalDto,
  OrganigramaQueryDto,
  PaginationPuestoOrganizacionalDto,
  UpdateOpcionesPuestoDto,
  UpdatePuestoOrganizacionalDto,
} from './dto';
import {
  CATALOGOS_ESTRUCTURA,
  ESTRUCTURA_ERROR_CODES,
  NIVEL_OPERATIVO,
  NIVEL_RAIZ,
  TIPO_LINEA_PUNTEADA,
  errorEstructura,
  traducirErrorSqlEstructura,
} from './utils/estructura.util';

const PATH = 'estructura-organizacional';

const RELACIONES = [
  'area',
  'nivelJerarquico',
  'tipoLinea',
  'puestoSuperior',
  'puestoSuplente',
];

interface NodoOrganigrama {
  id: string;
  codigo: string;
  nombre: string;
  area: CatalogoOpciones | null;
  nivelJerarquico: CatalogoOpciones | null;
  tipoLinea: CatalogoOpciones | null;
  puestoSuperiorId: string | null;
  puestoSuplente: {
    id: string;
    codigo: string;
    nombre: string;
    activo: boolean;
  } | null;
  activo: boolean;
  coincide: boolean;
  hijos: NodoOrganigrama[];
}

@Injectable()
export class PuestosOrganizacionalesService extends BaseService {
  protected readonly logger = new Logger(PuestosOrganizacionalesService.name);

  constructor(
    @Inject('PUESTO_ORGANIZACIONAL_REPOSITORY')
    private readonly puestoRepository: Repository<PuestoOrganizacional>,

    @Inject('CATALOGO_OPCIONES_REPOSITORY')
    private readonly opcionRepository: Repository<CatalogoOpciones>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  /** POST /estructura-organizacional */
  async create(createDto: CreatePuestoOrganizacionalDto) {
    try {
      await this.validarCodigoUnico(createDto.codigo);

      const { nivel, tipoLinea } = await this.validarCatalogos({
        areaId: createDto.areaId,
        nivelJerarquicoId: createDto.nivelJerarquicoId,
        tipoLineaId: createDto.tipoLineaId,
      });

      const superior = createDto.puestoSuperiorId
        ? await this.obtenerPuesto(createDto.puestoSuperiorId)
        : null;

      const suplente = createDto.puestoSuplenteId
        ? await this.obtenerPuesto(createDto.puestoSuplenteId)
        : null;

      await this.validarReglas({
        idActual: null,
        nivel,
        tipoLinea,
        superior,
        suplente,
      });

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const saved = await this.puestoRepository.save(
        this.puestoRepository.create({
          ...createDto,
          puestoSuperiorId: createDto.puestoSuperiorId ?? null,
          puestoSuplenteId: createDto.puestoSuplenteId ?? null,
          activo: createDto.activo ?? true,
        }),
      );

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(saved.id),
        null,
        HttpStatus.CREATED,
        'Puesto organizacional creado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-01', 'Error al crear puesto organizacional');
    }
  }

  /** GET /estructura-organizacional */
  async findAll(paginationDto: PaginationPuestoOrganizacionalDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        areaId,
        nivelJerarquicoId,
        tipoLineaId,
        activo,
        incluirInactivos,
      } = paginationDto;

      const qb = this.puestoRepository
        .createQueryBuilder('p')
        .leftJoinAndSelect('p.area', 'area')
        .leftJoinAndSelect('p.nivelJerarquico', 'nivel')
        .leftJoinAndSelect('p.tipoLinea', 'tipoLinea')
        .leftJoinAndSelect('p.puestoSuperior', 'superior')
        .leftJoinAndSelect('p.puestoSuplente', 'suplente');

      if (busqueda) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('p.codigo LIKE :busqueda')
              .orWhere('p.nombre LIKE :busqueda')
              .orWhere('area.nombre LIKE :busqueda')
              .orWhere('nivel.nombre LIKE :busqueda')
              .orWhere('tipoLinea.nombre LIKE :busqueda');
          }),
          { busqueda: `%${busqueda}%` },
        );
      }

      if (activo !== undefined) {
        qb.andWhere('p.activo = :activo', { activo });
      } else if (!incluirInactivos) {
        qb.andWhere('p.activo = :activo', { activo: true });
      }

      if (areaId) {
        qb.andWhere('p.areaId = :areaId', { areaId });
      }

      if (nivelJerarquicoId) {
        qb.andWhere('p.nivelJerarquicoId = :nivelJerarquicoId', {
          nivelJerarquicoId,
        });
      }

      if (tipoLineaId) {
        qb.andWhere('p.tipoLineaId = :tipoLineaId', { tipoLineaId });
      }

      qb.orderBy('nivel.orden', 'ASC').addOrderBy('p.codigo', 'ASC');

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
        'Puestos organizacionales listados correctamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-02', 'Error listando puestos organizacionales');
    }
  }

  /** GET /estructura-organizacional/organigrama */
  async findOrganigrama(organigramaQueryDto: OrganigramaQueryDto) {
    try {
      const incluirInactivos = organigramaQueryDto.incluirInactivos ?? false;
      const busqueda = organigramaQueryDto.busqueda?.trim().toLowerCase();

      const qb = this.puestoRepository
        .createQueryBuilder('p')
        .leftJoinAndSelect('p.area', 'area')
        .leftJoinAndSelect('p.nivelJerarquico', 'nivel')
        .leftJoinAndSelect('p.tipoLinea', 'tipoLinea')
        .leftJoinAndSelect('p.puestoSuplente', 'suplente');

      if (!incluirInactivos) {
        qb.andWhere('p.activo = :activo', { activo: true });
      }

      qb.orderBy('nivel.orden', 'ASC').addOrderBy('p.codigo', 'ASC');

      const puestos = await qb.getMany();
      const nodos = new Map<string, NodoOrganigrama>();

      for (const puesto of puestos) {
        nodos.set(puesto.id, {
          id: puesto.id,
          codigo: puesto.codigo,
          nombre: puesto.nombre,
          area: puesto.area ?? null,
          nivelJerarquico: puesto.nivelJerarquico ?? null,
          tipoLinea: puesto.tipoLinea ?? null,
          puestoSuperiorId: puesto.puestoSuperiorId ?? null,
          puestoSuplente: puesto.puestoSuplente
            ? {
                id: puesto.puestoSuplente.id,
                codigo: puesto.puestoSuplente.codigo,
                nombre: puesto.puestoSuplente.nombre,
                activo: puesto.puestoSuplente.activo,
              }
            : null,
          activo: puesto.activo,
          coincide: false,
          hijos: [],
        });
      }

      const raices: NodoOrganigrama[] = [];

      for (const puesto of puestos) {
        const nodo = nodos.get(puesto.id)!;
        const padre = puesto.puestoSuperiorId
          ? nodos.get(puesto.puestoSuperiorId)
          : undefined;

        if (padre) {
          padre.hijos.push(nodo);
        } else {
          raices.push(nodo);
        }
      }

      let arbol = raices;

      if (busqueda) {
        for (const nodo of nodos.values()) {
          nodo.coincide = this.coincideBusqueda(nodo, busqueda);
        }

        arbol = raices
          .map((raiz) => this.podarArbol(raiz))
          .filter((nodo): nodo is NodoOrganigrama => nodo !== null);
      }

      return this.customSuccessResponse(
        { total: puestos.length, arbol },
        null,
        HttpStatus.OK,
        'Organigrama generado correctamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-03', 'Error generando el organigrama');
    }
  }

  /** GET /estructura-organizacional/:id */
  async findOne(id: string) {
    try {
      await this.obtenerPuesto(id);

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(id),
        null,
        HttpStatus.OK,
        'Puesto organizacional encontrado',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-04', 'Error obteniendo puesto organizacional');
    }
  }

  /** PATCH /estructura-organizacional/:id */
  async update(id: string, updateDto: UpdatePuestoOrganizacionalDto) {
    try {
      const puesto = await this.obtenerPuesto(id);

      if (updateDto.codigo && updateDto.codigo !== puesto.codigo) {
        await this.validarCodigoUnico(updateDto.codigo, id);
      }

      const { nivel, tipoLinea } = await this.validarCatalogos({
        areaId: updateDto.areaId ?? puesto.areaId,
        nivelJerarquicoId:
          updateDto.nivelJerarquicoId ?? puesto.nivelJerarquicoId,
        tipoLineaId: updateDto.tipoLineaId ?? puesto.tipoLineaId,
      });

      const puestoSuperiorId =
        updateDto.puestoSuperiorId !== undefined
          ? updateDto.puestoSuperiorId
          : puesto.puestoSuperiorId;

      const puestoSuplenteId =
        updateDto.puestoSuplenteId !== undefined
          ? updateDto.puestoSuplenteId
          : puesto.puestoSuplenteId;

      const superior = puestoSuperiorId
        ? await this.obtenerPuesto(puestoSuperiorId)
        : null;

      const suplente = puestoSuplenteId
        ? await this.obtenerPuesto(puestoSuplenteId)
        : null;

      await this.validarReglas({
        idActual: id,
        nivel,
        tipoLinea,
        superior,
        suplente,
      });

      const activo = updateDto.activo ?? puesto.activo;
      if (updateDto.activo === false && puesto.activo) {
        await this.verificarSubordinadosActivos(id);
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      Object.assign(puesto, updateDto);
      if (updateDto.puestoSuperiorId === null) {
        puesto.puestoSuperiorId = null;
      }
      if (updateDto.puestoSuplenteId === null) {
        puesto.puestoSuplenteId = null;
      }
      puesto.activo = activo;

      await this.puestoRepository.save(puesto);

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(id),
        null,
        HttpStatus.OK,
        'Puesto organizacional actualizado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(
        error,
        'ORG-05',
        'Error actualizando puesto organizacional',
      );
    }
  }

  /** PATCH /estructura-organizacional/:id/opciones */
  async updateOpciones(id: string, updateDto: UpdateOpcionesPuestoDto) {
    try {
      const puesto = await this.obtenerPuesto(id);

      if (updateDto.activo === false) {
        await this.verificarSubordinadosActivos(id);
      }

      if (updateDto.puestoSuplenteId !== undefined) {
        if (updateDto.puestoSuplenteId === null) {
          puesto.puestoSuplenteId = null;
        } else {
          const suplente = await this.obtenerPuesto(
            updateDto.puestoSuplenteId,
          );
          await this.validarSuplente(id, suplente);
          puesto.puestoSuplenteId = suplente.id;
        }
      }

      if (updateDto.activo !== undefined) {
        puesto.activo = updateDto.activo;
      }

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.puestoRepository.save(puesto);

      return this.customSuccessResponse(
        await this.obtenerConRelaciones(id),
        null,
        HttpStatus.OK,
        'Opciones del puesto actualizadas exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-06', 'Error actualizando opciones del puesto');
    }
  }

  /** DELETE /estructura-organizacional/:id */
  async remove(id: string) {
    try {
      const puesto = await this.obtenerPuesto(id);

      // Regla D3: no se elimina un puesto con subordinados activos.
      await this.verificarSubordinadosActivos(id);

      // PUNTO DE CONTROL: validaciones completadas, antes de la escritura.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.puestoRepository.manager.transaction(async (manager) => {
        const repo = manager.getRepository(PuestoOrganizacional);

        // La FK de suplencia es NO ACTION: se limpian las referencias antes
        // del borrado lógico para no dejar vínculos a un registro eliminado.
        await repo.update(
          { puestoSuplenteId: id },
          { puestoSuplenteId: null },
        );

        await repo.update({ id }, { activo: false });
        await repo.softDelete({ id });
      });

      return this.customSuccessResponse(
        puesto,
        null,
        HttpStatus.OK,
        'Puesto organizacional eliminado exitosamente',
        PATH,
      );
    } catch (error) {
      this.relanzar(error, 'ORG-07', 'Error eliminando puesto organizacional');
    }
  }

  // ─── Helpers de validación ───────────────────────────────────────────────

  private async validarCodigoUnico(
    codigo: string,
    idExcluir?: string,
  ): Promise<void> {
    const existente = await this.puestoRepository.findOne({
      where: { codigo },
    });

    if (existente && existente.id !== idExcluir) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.CODIGO,
        `Ya existe un puesto organizacional con el código ${codigo}`,
      );
    }
  }

  private async validarCatalogos(valores: {
    areaId: string;
    nivelJerarquicoId: string;
    tipoLineaId: string;
  }): Promise<{ nivel: CatalogoOpciones; tipoLinea: CatalogoOpciones }> {
    await this.validarOpcion(
      valores.areaId,
      CATALOGOS_ESTRUCTURA.AREA,
      'Área / Unidad',
    );

    const nivel = await this.validarOpcion(
      valores.nivelJerarquicoId,
      CATALOGOS_ESTRUCTURA.NIVEL,
      'Nivel Jerárquico',
    );

    const tipoLinea = await this.validarOpcion(
      valores.tipoLineaId,
      CATALOGOS_ESTRUCTURA.TIPO_LINEA,
      'Tipo de Línea',
    );

    return { nivel, tipoLinea };
  }

  private async validarOpcion(
    id: string,
    catalogoCodigo: string,
    etiqueta: string,
  ): Promise<CatalogoOpciones> {
    const opcion = await this.opcionRepository.findOne({
      where: { id },
      relations: { catalogo: true },
    });

    if (
      !opcion ||
      !opcion.activo ||
      !opcion.catalogo ||
      opcion.catalogo.codigo !== catalogoCodigo
    ) {
      return errorEstructura(
        ESTRUCTURA_ERROR_CODES.CATALOGO_INVALIDO,
        `La opción de ${etiqueta} no existe, está inactiva o no pertenece al catálogo ${catalogoCodigo}.`,
      );
    }

    return opcion;
  }

  private async validarReglas(reglas: {
    idActual: string | null;
    nivel: CatalogoOpciones;
    tipoLinea: CatalogoOpciones;
    superior: PuestoOrganizacional | null;
    suplente: PuestoOrganizacional | null;
  }): Promise<void> {
    const { idActual, nivel, tipoLinea, superior, suplente } = reglas;

    // ORG-ERR-001: raíz sin superior y obligatoriedad en niveles inferiores.
    if (!superior) {
      if (nivel.codigo !== NIVEL_RAIZ || nivel.orden !== 1) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.JERARQUIA,
          'Solo el puesto de nivel DIRECTIVO (raíz) puede no tener puesto superior.',
        );
      }
    } else {
      if (idActual && superior.id === idActual) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.CICLO,
          'Un puesto no puede ser su propio puesto superior.',
        );
      }

      if (!superior.activo) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.JERARQUIA,
          'El puesto superior seleccionado está inactivo.',
        );
      }

      if (nivel.orden === 1) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.JERARQUIA,
          'El nivel raíz DIRECTIVO no puede tener puesto superior.',
        );
      }

      const ordenSuperior = superior.nivelJerarquico?.orden;
      if (ordenSuperior === undefined || ordenSuperior !== nivel.orden - 1) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.JERARQUIA,
          'El puesto superior debe pertenecer al nivel jerárquico inmediatamente anterior.',
        );
      }

      if (idActual) {
        await this.validarCicloSuperior(idActual, superior);
      }
    }

    // ORG-ERR-003: la línea punteada no aplica a niveles operativos.
    if (
      tipoLinea.codigo === TIPO_LINEA_PUNTEADA &&
      nivel.codigo === NIVEL_OPERATIVO
    ) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.TIPO_LINEA_NIVEL,
        'La línea punteada de asesoría / comité no está permitida en el nivel OPERATIVO.',
      );
    }

    if (suplente) {
      await this.validarSuplente(idActual, suplente);
    }
  }

  private async validarSuplente(
    idActual: string | null,
    suplente: PuestoOrganizacional,
  ): Promise<void> {
    if (idActual && suplente.id === idActual) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.SUPLENTE_INVALIDO,
        'Un puesto no puede ser su propio suplente.',
      );
    }

    if (!suplente.activo) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.SUPLENTE_INVALIDO,
        'El puesto suplente seleccionado está inactivo.',
      );
    }

    if (idActual && (await this.esDescendiente(suplente.id, idActual))) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.SUPLENTE_INVALIDO,
        'El puesto suplente no puede ser un subordinado del puesto titular.',
      );
    }
  }

  private async validarCicloSuperior(
    idActual: string,
    superior: PuestoOrganizacional,
  ): Promise<void> {
    let actual = superior.puestoSuperiorId ?? null;
    let profundidad = 0;

    while (actual && profundidad < 100) {
      if (actual === idActual) {
        errorEstructura(
          ESTRUCTURA_ERROR_CODES.CICLO,
          'El puesto superior seleccionado es descendiente del puesto que se intenta editar (ciclo jerárquico).',
        );
      }

      const ancestro: PuestoOrganizacional | null =
        await this.puestoRepository.findOne({
          where: { id: actual },
          select: { id: true, puestoSuperiorId: true },
        });

      actual = ancestro?.puestoSuperiorId ?? null;
      profundidad += 1;
    }
  }

  private async esDescendiente(
    candidatoId: string,
    ancestroId: string,
  ): Promise<boolean> {
    let actual: string | null = candidatoId;
    let profundidad = 0;

    while (actual && profundidad < 100) {
      if (actual === ancestroId) return true;

      const puesto: PuestoOrganizacional | null =
        await this.puestoRepository.findOne({
          where: { id: actual },
          select: { id: true, puestoSuperiorId: true },
        });

      actual = puesto?.puestoSuperiorId ?? null;
      profundidad += 1;
    }

    return false;
  }

  private async verificarSubordinadosActivos(id: string): Promise<void> {
    const subordinados = await this.puestoRepository.count({
      where: { puestoSuperiorId: id, activo: true },
    });

    if (subordinados > 0) {
      errorEstructura(
        ESTRUCTURA_ERROR_CODES.DEPENDENCIAS,
        `No se puede inactivar ni eliminar el puesto: tiene ${subordinados} subordinado(s) activo(s). Reasígnelos o inactívelos primero.`,
      );
    }
  }

  // ─── Helpers de consulta ─────────────────────────────────────────────────

  private async obtenerPuesto(id: string): Promise<PuestoOrganizacional> {
    const puesto = await this.puestoRepository.findOne({
      where: { id },
      relations: RELACIONES,
    });

    if (!puesto) {
      return errorEstructura(
        ESTRUCTURA_ERROR_CODES.NO_ENCONTRADO,
        `Puesto organizacional con ID ${id} no encontrado`,
      );
    }

    return puesto;
  }

  private async obtenerConRelaciones(
    id: string,
  ): Promise<PuestoOrganizacional> {
    return this.puestoRepository.findOne({
      where: { id },
      relations: RELACIONES,
    }) as Promise<PuestoOrganizacional>;
  }

  private coincideBusqueda(
    nodo: NodoOrganigrama,
    busqueda: string,
  ): boolean {
    return [
      nodo.codigo,
      nodo.nombre,
      nodo.area?.nombre,
      nodo.nivelJerarquico?.nombre,
      nodo.tipoLinea?.nombre,
    ].some((valor) => valor?.toLowerCase().includes(busqueda));
  }

  /** Conserva la coincidencia y sus ancestros; descarta ramas sin resultados. */
  private podarArbol(nodo: NodoOrganigrama): NodoOrganigrama | null {
    nodo.hijos = nodo.hijos
      .map((hijo) => this.podarArbol(hijo))
      .filter((hijo): hijo is NodoOrganigrama => hijo !== null);

    if (nodo.coincide || nodo.hijos.length > 0) {
      return nodo;
    }

    return null;
  }

  private relanzar(error: unknown, codigo: string, mensaje: string): never {
    const traducido = traducirErrorSqlEstructura(error);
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
