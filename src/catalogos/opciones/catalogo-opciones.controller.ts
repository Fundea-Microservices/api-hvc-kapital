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
import { CatalogoOpcionesService } from './catalogo-opciones.service';
import {
  CreateCatalogoOpcionDto,
  PaginationCatalogoOpcionDto,
  UpdateCatalogoOpcionDto,
} from '../dto';
import { AdminOnly } from 'src/common/decorators/admin.decorator';
import { AdminOnlyGuard } from 'src/common/guards/admin-only.guard';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';

const PATH = 'catalogos';

const EJEMPLO_OPCION = {
  id: '6d86227b-027d-4ca0-a8e5-f1826fe4a66c',
  catalogoId: '3f46a1f3-1b4d-4b28-bc23-6f1c7ab9e67d',
  opcionPadreId: null,
  codigo: 'AGE-001',
  nombre: 'Casa Central Zona Pradera',
  orden: 1,
  porDefecto: true,
  activo: true,
  created_at: '2026-11-27T10:30:00',
  updated_at: null,
  deleted_at: null,
};

@ApiTags('Catálogos Maestros')
@ApiBearerAuth('jwt')
@Controller(`${PATH}/:catalogoId/opciones`)
export class CatalogoOpcionesController {
  constructor(private readonly opcionesService: CatalogoOpcionesService) {}

  @Get()
  @ApiOperation({
    summary: 'Listar las opciones de un catálogo',
    description:
      'Opciones ordenadas por `orden` ascendente, con búsqueda y filtros `opcionPadreId` y `activo`. Con `incluirOpcionId` (modo edición) se agrega la opción asignada aunque esté inactiva.',
  })
  @ApiParam({ name: 'catalogoId', format: 'uuid' })
  @ApiOkResponse({
    description: 'Opciones del catálogo.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '27/11/2026 10:30:00',
        message: 'Opciones del catálogo listadas correctamente',
        data: [EJEMPLO_OPCION],
        metadata: { total: 1, page: 1, limit: 10 },
      },
    },
  })
  findAll(
    @Param('catalogoId', ParseGuidPipe) catalogoId: string,
    @Query() paginationDto: PaginationCatalogoOpcionDto,
  ) {
    return this.opcionesService.findByCatalogo(catalogoId, paginationDto);
  }

  @Post()
  @RequirePermissions('CATALOGO_CREAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Crear una opción de catálogo',
    description:
      'Valida la consistencia con el catálogo padre (CAT-ERR-03) y la exclusividad de `porDefecto` por rama en una transacción.',
  })
  @ApiParam({ name: 'catalogoId', format: 'uuid' })
  @ApiCreatedResponse({
    description: 'Opción creada correctamente.',
    schema: {
      example: {
        success: true,
        statusCode: '201',
        path: PATH,
        timestamp: '27/11/2026 10:30:00',
        message: 'Opción de catálogo creada exitosamente',
        data: EJEMPLO_OPCION,
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'CAT-ERR-01 código duplicado, CAT-ERR-03 jerarquía inválida o CAT-ERR-06 catálogo inexistente.',
  })
  create(
    @Param('catalogoId', ParseGuidPipe) catalogoId: string,
    @Body() createDto: CreateCatalogoOpcionDto,
  ) {
    return this.opcionesService.create(catalogoId, createDto);
  }

  @Patch(':opcionId')
  @RequirePermissions('CATALOGO_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Actualizar una opción de catálogo',
    description:
      'Actualización parcial. Mantiene el vínculo con una opción padre inactiva si no se cambia; si se cambia, exige una opción padre activa del catálogo padre.',
  })
  @ApiParam({ name: 'catalogoId', format: 'uuid' })
  @ApiParam({ name: 'opcionId', format: 'uuid' })
  @ApiOkResponse({ description: 'Opción actualizada.' })
  update(
    @Param('catalogoId', ParseGuidPipe) catalogoId: string,
    @Param('opcionId', ParseGuidPipe) opcionId: string,
    @Body() updateDto: UpdateCatalogoOpcionDto,
  ) {
    return this.opcionesService.update(catalogoId, opcionId, updateDto);
  }

  @Delete(':opcionId')
  @RequirePermissions('CATALOGO_ELIMINAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Eliminar una opción de catálogo',
    description:
      'Eliminación lógica. Se rechaza con CAT-ERR-04 si tiene opciones hijas o si está referenciada por la configuración general; en ese caso use activo = false.',
  })
  @ApiParam({ name: 'catalogoId', format: 'uuid' })
  @ApiParam({ name: 'opcionId', format: 'uuid' })
  @ApiOkResponse({ description: 'Opción eliminada.' })
  remove(
    @Param('catalogoId', ParseGuidPipe) catalogoId: string,
    @Param('opcionId', ParseGuidPipe) opcionId: string,
  ) {
    return this.opcionesService.remove(catalogoId, opcionId);
  }
}