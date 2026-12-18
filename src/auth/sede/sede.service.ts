import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@nestjs/common';
import { Like, Repository } from 'typeorm';
import { Sede } from 'database/entities/sede.entity';
import { CatalogoOpciones } from 'database/entities/catalogos/catalogo-opciones.entity';
import { BaseService } from 'src/common';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CreateSedeDto, UpdateSedeDto } from './dto';
import { AuthorizationExecutorService } from '../usuarios/authorization-executor.service';

const RELACIONES: string[] = ['pais', 'departamento', 'municipio'];

@Injectable()
export class SedeService extends BaseService {
  constructor(
    @Inject('SEDE_REPOSITORY')
    private readonly sedeRepository: Repository<Sede>,

    @Inject('CATALOGO_OPCIONES_REPOSITORY')
    private readonly opcionRepository: Repository<CatalogoOpciones>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  protected readonly logger = new Logger('SedeService');

  private async obtenerOpcion(
    id: string | null | undefined,
    catalogoCodigo: string,
  ): Promise<CatalogoOpciones | null> {
    if (!id) return null;
    const opcion = await this.opcionRepository.findOne({
      where: { id },
      relations: ['catalogo'],
    });
    if (
      !opcion ||
      !opcion.activo ||
      (opcion.catalogo?.codigo ?? '').toUpperCase() !== catalogoCodigo
    ) {
      return null;
    }
    return opcion;
  }

  /**
   * Valida la jerarquía PAIS → DEPARTAMENTO → MUNICIPIO y la regla de
   * Operador Autorizado. Aplica dual-write a las columnas legadas de texto.
   */
  private async validarUbicacion(
    dto: CreateSedeDto | UpdateSedeDto,
    actual?: Sede,
  ): Promise<void> {
    const paisId = dto.paisId !== undefined ? dto.paisId : actual?.paisId ?? null;
    const departamentoId =
      dto.departamentoId !== undefined
        ? dto.departamentoId
        : actual?.departamentoId ?? null;
    const municipioId =
      dto.municipioId !== undefined ? dto.municipioId : actual?.municipioId ?? null;

    const pais = await this.obtenerOpcion(paisId, 'PAIS');
    if (paisId && !pais) {
      throw new BadRequestException('SEDE-ERR-01: país no existe o está inactivo en el catálogo PAIS');
    }

    const depto = await this.obtenerOpcion(departamentoId, 'DEPARTAMENTO');
    if (
      departamentoId &&
      (!depto || !paisId || depto.opcionPadreId !== paisId)
    ) {
      throw new BadRequestException(
        'SEDE-ERR-02: el departamento no pertenece al país seleccionado',
      );
    }

    const muni = await this.obtenerOpcion(municipioId, 'MUNICIPIO');
    if (
      municipioId &&
      (!muni ||
        !departamentoId ||
        muni.opcionPadreId !== departamentoId)
    ) {
      throw new BadRequestException(
        'SEDE-ERR-03: el municipio no pertenece al departamento seleccionado',
      );
    }

    const esGuatemala = (pais?.codigo ?? '').trim().toUpperCase() === 'GT';

    if (paisId) {
      if (esGuatemala) {
        dto.operadorAutorizado = null;
      } else {
        const operador =
          dto.operadorAutorizado !== undefined
            ? dto.operadorAutorizado
            : actual?.operadorAutorizado;
        if (!operador || !String(operador).trim()) {
          throw new BadRequestException(
            'SEDE-ERR-04: operadorAutorizado es obligatorio fuera de Guatemala',
          );
        }
        dto.operadorAutorizado = String(operador).trim();
      }
    }

    // Dual-write a columnas legadas de texto.
    if (depto) {
      (dto as any).departamento = depto.nombre.toUpperCase();
      (dto as any).departamentoLegado = depto.nombre.toUpperCase();
    } else if (typeof dto.departamento === 'string') {
      (dto as any).departamentoLegado = dto.departamento.trim().toUpperCase();
      delete (dto as any).departamento;
    }
    if (muni) {
      (dto as any).municipio = muni.nombre.toUpperCase();
      (dto as any).municipioLegado = muni.nombre.toUpperCase();
    } else if (typeof dto.municipio === 'string') {
      (dto as any).municipioLegado = dto.municipio.trim().toUpperCase();
      delete (dto as any).municipio;
    }
  }

  private extraerDatosPersistibles(
    dto: CreateSedeDto | UpdateSedeDto,
  ): Record<string, unknown> {
    const datos: Record<string, unknown> = { ...dto };
    // `departamento`/`municipio` del DTO son texto legado; nunca sobrescriben
    // las relaciones de la entidad.
    delete datos['departamento'];
    delete datos['municipio'];
    delete datos['id'];

    for (const campo of ['nombre', 'telefono', 'direccion', 'correoElectronico', 'operadorAutorizado']) {
      if (typeof datos[campo] === 'string') {
        const texto = (datos[campo] as string).trim();
        datos[campo] = texto === '' ? null : texto;
      }
    }
    for (const campo of ['paisId', 'departamentoId', 'municipioId']) {
      if (datos[campo] === '') datos[campo] = null;
    }
    return datos;
  }

  // AUT-50
  async create(createDto: CreateSedeDto) {
    try {
      await this.validarUbicacion(createDto);
      const datos = this.extraerDatosPersistibles(createDto);

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const sede = this.sedeRepository.create(datos as Partial<Sede>);
      const saved = await this.sedeRepository.save(sede);
      const resultado = await this.sedeRepository.findOne({
        where: { id: saved.id },
        relations: RELACIONES,
      });
      return this.customSuccessResponse(
        resultado ?? saved,
        null,
        HttpStatus.CREATED,
        'Sede creada exitosamente',
        'auth/sedes',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-50', 'Error al crear sede');
    }
  }

  // AUT-51
  async findAll(paginationDto: PaginationDto) {
    try {
      const { page, limit, busqueda, todos } = paginationDto;
      const where = busqueda
        ? [
            { nombre: Like(`%${busqueda}%`) },
            { municipioLegado: Like(`%${busqueda}%`) },
            { departamentoLegado: Like(`%${busqueda}%`) },
          ]
        : {};

      if (todos) {
        const [data, total] = await this.sedeRepository.findAndCount({
          where,
          relations: RELACIONES,
          order: { nombre: 'ASC' },
        });
        return this.customSuccessResponse(
          data,
          { total, page: 1, limit: total },
          HttpStatus.OK,
          'Sedes listadas correctamente',
          'auth/sedes',
        );
      }

      const [data, total] = await this.sedeRepository.findAndCount({
        where,
        relations: RELACIONES,
        skip: (page - 1) * limit,
        take: limit,
        order: { nombre: 'ASC' },
      });

      return this.customSuccessResponse(
        data,
        { total, page, limit },
        HttpStatus.OK,
        'Sedes listadas correctamente',
        'auth/sedes',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-51', 'Error al listar sedes');
    }
  }

  // AUT-52
  async findOne(id: string) {
    try {
      const sede = await this.sedeRepository.findOne({
        where: { id },
        relations: RELACIONES,
      });
      if (!sede) {
        return this.customThrowError(null, 'AUT-52-01', `Sede con ID ${id} no encontrada`);
      }
      return this.customSuccessResponse(sede, null, HttpStatus.OK, 'Sede encontrada', 'auth/sedes');
    } catch (error) {
      this.customThrowError(error, 'AUT-52', 'Error al buscar sede');
    }
  }

  // AUT-53
  async update(id: string, updateDto: UpdateSedeDto) {
    try {
      const sede = await this.sedeRepository.findOneBy({ id });
      if (!sede) {
        return this.customThrowError(null, 'AUT-53-01', `Sede con ID ${id} no encontrada`);
      }

      await this.validarUbicacion(updateDto, sede);
      const datos = this.extraerDatosPersistibles(updateDto);

      // PUNTO DE CONTROL: validaciones y parseos completados, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.sedeRepository.update(id, datos as any);
      const updated = await this.sedeRepository.findOne({
        where: { id },
        relations: RELACIONES,
      });
      return this.customSuccessResponse(
        updated,
        null,
        HttpStatus.OK,
        'Sede actualizada correctamente',
        'auth/sedes',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-53', 'Error al actualizar sede');
    }
  }

  // AUT-54
  async remove(id: string) {
    try {
      const sede = await this.sedeRepository.findOneBy({ id });
      if (!sede) {
        return this.customThrowError(null, 'AUT-54-01', `Sede con ID ${id} no encontrada`);
      }
      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.sedeRepository.delete(id);
      return this.customSuccessResponse(
        null,
        null,
        HttpStatus.OK,
        'Sede eliminada exitosamente',
        'auth/sedes',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-54', 'Error al eliminar sede');
    }
  }
}
