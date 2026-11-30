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
import { CatalogosService } from './catalogos.service';
import {
  CreateCatalogoDto,
  PaginationCatalogoDto,
  PaginationCatalogoOpcionDto,
  UpdateCatalogoDto,
} from './dto';
import { AdminOnly } from 'src/common/decorators/admin.decorator';
import { AdminOnlyGuard } from 'src/common/guards/admin-only.guard';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';

const PATH = 'catalogos';

const EJEMPLO_CATALOGO = {
  id: '3f46a1f3-1b4d-4b28-bc23-6f1c7ab9e67d',
  funcionalidadId: 'c4d5e6f7-1a2b-4c3d-9e8f-0a1b2c3d4e5f',
  catalogoPadreId: null,
  codigo: 'CASA_CENTRAL',
  nombre: 'Casa Central',
  descripcion: 'Sucursales habilitadas como casa central',
  activo: true,
  created_at: '2026-11-27T10:30:00',
  updated_at: null,
  deleted_at: null,
};

@ApiTags('Catálogos Maestros')
@ApiBearerAuth('jwt')
@Controller(PATH)
export class CatalogosController {
  constructor(private readonly catalogosService: CatalogosService) {}

  @Post()
  @RequirePermissions('CATALOGO_CREAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Crear un catálogo maestro',
    description:
      'Crea un catálogo raíz (sin `catalogoPadreId`) o hijo. El código se guarda en mayúsculas y es único entre los catálogos vivos.',
  })
  @ApiCreatedResponse({
    description: 'Catálogo creado correctamente.',
    schema: {
      example: {
        success: true,
        statusCode: '201',
        path: PATH,
        timestamp: '27/11/2026 10:30:00',
        message: 'Catálogo creado exitosamente',
        data: EJEMPLO_CATALOGO,
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'CAT-ERR-01 código duplicado, CAT-ERR-02 catálogo padre inválido o CAT-ERR-06 funcionalidad inexistente.',
  })
  create(@Body() createDto: CreateCatalogoDto) {
    return this.catalogosService.create(createDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar catálogos maestros',
    description:
      'Listado paginado (o completo con `todos=true`) con búsqueda y filtros `moduloId`, `funcionalidadId`, `catalogoPadreId`, `raiz` y `activo`.',
  })
  @ApiOkResponse({
    description: 'Listado de catálogos.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '27/11/2026 10:30:00',
        message: 'Catálogos listados correctamente',
        data: [EJEMPLO_CATALOGO],
        metadata: { total: 1, page: 1, limit: 10 },
      },
    },
  })
  findAll(@Query() paginationDto: PaginationCatalogoDto) {
    return this.catalogosService.findAll(paginationDto);
  }

  @Get('codigo/:codigo/opciones')
  @ApiOperation({
    summary: 'Listar opciones activas por código de catálogo',
    description:
      'Atajo para selectores: resuelve el catálogo por `codigo` (CASA_CENTRAL, PAIS, MONEDA, ...) y devuelve sus opciones activas ordenadas por `orden`.',
  })
  @ApiParam({ name: 'codigo', description: 'Código del catálogo.', example: 'PAIS' })
  @ApiOkResponse({ description: 'Catálogo y sus opciones activas.' })
  @ApiResponse({ status: 400, description: 'CAT-ERR-06: no existe un catálogo activo con ese código.' })
  findOpcionesPorCodigo(
    @Param('codigo') codigo: string,
    @Query() paginationDto: PaginationCatalogoOpcionDto,
  ) {
    return this.catalogosService.findOpcionesPorCodigo(codigo, paginationDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar un catálogo por su UUID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Catálogo encontrado.' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.catalogosService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions('CATALOGO_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Actualizar un catálogo maestro',
    description:
      'Actualización parcial. Cambiar `catalogoPadreId` se bloquea si el catálogo ya tiene opciones (CAT-ERR-05) y se rechazan ciclos jerárquicos (CAT-ERR-02).',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Catálogo actualizado.' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() updateDto: UpdateCatalogoDto,
  ) {
    return this.catalogosService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('CATALOGO_ELIMINAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Eliminar un catálogo maestro',
    description:
      'Eliminación lógica. Se rechaza con CAT-ERR-04 si conserva catálogos hijos u opciones; en ese caso desactive el catálogo.',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ description: 'Catálogo eliminado.' })
  remove(@Param('id', ParseGuidPipe) id: string) {
    return this.catalogosService.remove(id);
  }
}