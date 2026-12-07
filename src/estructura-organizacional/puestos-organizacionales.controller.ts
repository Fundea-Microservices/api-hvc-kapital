import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminOnly } from 'src/common/decorators/admin.decorator';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { AdminOnlyGuard } from 'src/common/guards/admin-only.guard';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';
import { PuestosOrganizacionalesService } from './puestos-organizacionales.service';
import {
  CreatePuestoOrganizacionalDto,
  OrganigramaQueryDto,
  PaginationPuestoOrganizacionalDto,
  UpdateOpcionesPuestoDto,
  UpdatePuestoOrganizacionalDto,
} from './dto';

const PATH = 'estructura-organizacional';

const EJEMPLO_PUESTO = {
  id: '3d6f0c1e-8b2a-4f5c-9a71-2e4b6c8d0f13',
  codigo: 'PST-GOB-01',
  nombre: 'Gerente General',
  areaId: '6d86227b-027d-4ca0-a8e5-f1826fe4a66c',
  nivelJerarquicoId: '4b7a2c9d-1e3f-4a6b-8c0d-5e7f9a1b3c2d',
  tipoLineaId: '9c1e3a5b-7d9f-4b2c-8e0a-6f4d2b1c3a5e',
  puestoSuperiorId: null,
  puestoSuplenteId: null,
  activo: true,
  created_at: '2026-12-01T09:00:00',
  updated_at: null,
  deleted_at: null,
};

@ApiTags('Estructura Organizacional')
@ApiBearerAuth('jwt')
@Controller(PATH)
export class PuestosOrganizacionalesController {
  constructor(
    private readonly puestoService: PuestosOrganizacionalesService,
  ) {}

  @Post()
  @RequirePermissions('ESTRUCTURA_CREAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Crear un puesto organizacional',
    description:
      'Valida los catálogos AREA_UNIDAD, NIVEL_JERARQUICO y TIPO_LINEA, la obligatoriedad del puesto superior (ORG-ERR-001), el código único (ORG-ERR-002), la compatibilidad tipo de línea / nivel (ORG-ERR-003) y los ciclos jerárquicos (ORG-ERR-004).',
  })
  @ApiCreatedResponse({
    description: 'Puesto organizacional creado.',
    schema: {
      example: {
        success: true,
        statusCode: '201',
        path: PATH,
        timestamp: '01/12/2026 09:00:00',
        message: 'Puesto organizacional creado exitosamente',
        data: EJEMPLO_PUESTO,
        metadata: null,
      },
    },
  })
  @ApiResponse({ status: 428, description: 'Se requiere autorización previa.' })
  create(@Body() createDto: CreatePuestoOrganizacionalDto) {
    return this.puestoService.create(createDto);
  }

  @Get('organigrama')
  @RequirePermissions('ESTRUCTURA_LEER')
  @ApiOperation({
    summary: 'Generar el organigrama',
    description:
      'Construye el árbol por `puestoSuperiorId` con los catálogos resueltos. Por defecto excluye inactivos; con `busqueda` devuelve las coincidencias y sus ancestros (`coincide: true` en el nodo encontrado).',
  })
  @ApiOkResponse({
    description: 'Árbol del organigrama.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '01/12/2026 09:00:00',
        message: 'Organigrama generado correctamente',
        data: {
          total: 1,
          arbol: [{ ...EJEMPLO_PUESTO, coincide: false, hijos: [] }],
        },
        metadata: null,
      },
    },
  })
  findOrganigrama(@Query() query: OrganigramaQueryDto) {
    return this.puestoService.findOrganigrama(query);
  }

  @Get()
  @RequirePermissions('ESTRUCTURA_LEER')
  @ApiOperation({
    summary: 'Listar puestos organizacionales',
    description:
      'Listado paginado con búsqueda y filtros por área, nivel, tipo de línea, estado e `incluirInactivos`.',
  })
  @ApiOkResponse({ description: 'Listado de puestos organizacionales.' })
  findAll(@Query() paginationDto: PaginationPuestoOrganizacionalDto) {
    return this.puestoService.findAll(paginationDto);
  }

  @Get(':id')
  @RequirePermissions('ESTRUCTURA_LEER')
  @ApiOperation({ summary: 'Consultar un puesto organizacional por UUID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Puesto organizacional encontrado.' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.puestoService.findOne(id);
  }

  @Patch(':id/opciones')
  @RequirePermissions('ESTRUCTURA_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Actualizar estado y suplente de un puesto',
    description:
      'Actualización acotada de `activo` y `puestoSuplenteId`. No se inactiva un puesto con subordinados activos (ORG-ERR-006).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Opciones del puesto actualizadas.' })
  @ApiResponse({ status: 428, description: 'Se requiere autorización previa.' })
  updateOpciones(
    @Param('id', ParseGuidPipe) id: string,
    @Body() updateDto: UpdateOpcionesPuestoDto,
  ) {
    return this.puestoService.updateOpciones(id, updateDto);
  }

  @Patch(':id')
  @RequirePermissions('ESTRUCTURA_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Actualizar un puesto organizacional',
    description:
      'Actualización parcial con las mismas reglas de jerarquía, catálogos, ciclos y estado que la creación.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Puesto organizacional actualizado.' })
  @ApiResponse({ status: 428, description: 'Se requiere autorización previa.' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() updateDto: UpdatePuestoOrganizacionalDto,
  ) {
    return this.puestoService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('ESTRUCTURA_ELIMINAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Eliminar un puesto organizacional',
    description:
      'Borrado lógico. Se rechaza con ORG-ERR-006 si tiene subordinados activos; las referencias de suplencia se limpian en la misma transacción.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Puesto organizacional eliminado.' })
  @ApiResponse({ status: 428, description: 'Se requiere autorización previa.' })
  remove(@Param('id', ParseGuidPipe) id: string) {
    return this.puestoService.remove(id);
  }
}
