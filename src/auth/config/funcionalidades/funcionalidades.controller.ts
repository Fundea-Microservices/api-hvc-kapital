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
import { FuncionalidadesService } from './funcionalidades.service';
import {
  CreateFuncionalidadDto,
  PaginationFuncionalidadDto,
  ReorderFuncionalidadDto,
  UpdateFuncionalidadDto,
} from '../dto';
import { AdminOnly } from 'src/common/decorators/admin.decorator';
import { AdminOnlyGuard } from 'src/common/guards/admin-only.guard';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';

const EJEMPLO_MODULO = {
  id: 'a1b2c3d4-e5f6-4789-9012-3456789abcde',
  codigo: 'MOD_CREDITOS',
  nombre: 'Créditos',
  descripcion: 'Parámetros de originación, tasas y comisiones.',
  orden: 1,
  menuId: null,
  activo: true,
};

const EJEMPLO_FUNCIONALIDAD = {
  id: 'b7e2f8a1-4c3d-4e9b-8a12-9f0c1d2e3f4a',
  moduloId: EJEMPLO_MODULO.id,
  codigo: 'FUNC_CONFIG_GENERAL',
  nombre: 'Configuración General',
  descripcion: 'Parámetros y catálogos de la configuración institucional.',
  orden: 1,
  activo: true,
  created_at: '2026-11-20T10:30:00.000Z',
  updated_at: null,
  deleted_at: null,
};

const PATH = 'config/funcionalidades';

@ApiTags('Config - Funcionalidades')
@ApiBearerAuth('jwt')
@Controller(PATH)
export class FuncionalidadesController {
  constructor(
    private readonly funcionalidadesService: FuncionalidadesService,
  ) {}

  @Post()
  @RequirePermissions('CONFIG_CREAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Crear una funcionalidad de configuración',
    description:
      'Registra una funcionalidad de segundo nivel dentro de un módulo. Valida que `moduloId` exista, que el `codigo` sea único entre las funcionalidades vivas y que el `orden` esté libre dentro del módulo (si se omite, se asigna al final).',
  })
  @ApiCreatedResponse({
    description: 'Funcionalidad creada correctamente.',
    schema: {
      example: {
        success: true,
        statusCode: '201',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message: 'Funcionalidad de configuración creada exitosamente',
        data: EJEMPLO_FUNCIONALIDAD,
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Cuerpo inválido, no existe el módulo, ya existe una funcionalidad con ese código o el orden ya está ocupado en el módulo.',
  })
  create(@Body() createDto: CreateFuncionalidadDto) {
    return this.funcionalidadesService.create(createDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar funcionalidades de configuración',
    description:
      'Devuelve las funcionalidades ordenadas por `orden` y `nombre`, con su módulo, de forma paginada (o todas con `todos=true`). Filtros: `moduloId`, `busqueda`, `activo`.',
  })
  @ApiOkResponse({
    description: 'Listado de funcionalidades.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message: 'Funcionalidades de configuración listadas correctamente',
        data: [{ ...EJEMPLO_FUNCIONALIDAD, modulo: EJEMPLO_MODULO }],
        metadata: { total: 1, page: 1, limit: 10 },
      },
    },
  })
  findAll(@Query() paginationDto: PaginationFuncionalidadDto) {
    return this.funcionalidadesService.findAll(paginationDto);
  }

  @Get(':funcionalidadId/modulo')
  @ApiOperation({
    summary: 'Obtener el módulo de una funcionalidad',
    description:
      'Resuelve el `moduloId` y los datos básicos del módulo padre a partir de un `funcionalidadId`. Útil para preseleccionar el combo de Módulo al editar un parámetro `Config`.',
  })
  @ApiParam({
    name: 'funcionalidadId',
    format: 'uuid',
    description: 'UUID de la funcionalidad de configuración.',
  })
  @ApiOkResponse({
    description: 'Módulo resuelto a partir de la funcionalidad.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message:
          'Módulo obtenido correctamente a partir de la funcionalidad',
        data: {
          funcionalidadId: EJEMPLO_FUNCIONALIDAD.id,
          moduloId: EJEMPLO_MODULO.id,
          modulo: {
            id: EJEMPLO_MODULO.id,
            codigo: EJEMPLO_MODULO.codigo,
            nombre: EJEMPLO_MODULO.nombre,
            activo: EJEMPLO_MODULO.activo,
          },
        },
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'El funcionalidadId no es un UUID válido.',
  })
  @ApiResponse({
    status: 404,
    description: 'No existe una funcionalidad viva con ese id.',
  })
  findModuloByFuncionalidad(
    @Param('funcionalidadId', ParseGuidPipe) funcionalidadId: string,
  ) {
    return this.funcionalidadesService.findModuloByFuncionalidad(
      funcionalidadId,
    );
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Consultar una funcionalidad de configuración por su UUID',
    description: 'Incluye la relación `modulo`.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la funcionalidad de configuración.',
  })
  @ApiOkResponse({
    description: 'Funcionalidad encontrada.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message: 'Funcionalidad de configuración encontrada',
        data: { ...EJEMPLO_FUNCIONALIDAD, modulo: EJEMPLO_MODULO },
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'El id no es un UUID válido o no existe una funcionalidad con ese id.',
  })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.funcionalidadesService.findOne(id);
  }

  @Patch('reorder')
  @RequirePermissions('CONFIG_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Reordenar una funcionalidad de configuración',
    description:
      'Cambia el `orden` de una funcionalidad y desplaza de forma transaccional a las funcionalidades hermanas del mismo módulo (incluidas las inactivas) para no dejar huecos ni duplicados.',
  })
  @ApiOkResponse({
    description: 'Funcionalidad reordenada correctamente.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 11:00:00',
        message:
          'Funcionalidad de configuración reordenada exitosamente',
        data: { ...EJEMPLO_FUNCIONALIDAD, orden: 2 },
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'El cuerpo enviado no es válido o la funcionalidad no existe.',
  })
  @ApiResponse({
    status: 428,
    description: 'Se requiere autorización previa (CONFIG_EDITAR).',
  })
  reorder(@Body() reorderDto: ReorderFuncionalidadDto) {
    return this.funcionalidadesService.reorder(reorderDto);
  }

  @Patch(':id')
  @RequirePermissions('CONFIG_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Actualizar una funcionalidad de configuración',
    description:
      'Actualización parcial; permite reasignar `moduloId` validando que el módulo exista.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la funcionalidad de configuración.',
  })
  @ApiOkResponse({
    description: 'Funcionalidad actualizada.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message:
          'Funcionalidad de configuración actualizada exitosamente',
        data: { ...EJEMPLO_FUNCIONALIDAD, activo: false },
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Cuerpo inválido, no existe la funcionalidad o el módulo, o el código ya existe.',
  })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() updateDto: UpdateFuncionalidadDto,
  ) {
    return this.funcionalidadesService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('CONFIG_ELIMINAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Eliminar una funcionalidad de configuración',
    description:
      'Eliminación lógica (soft-delete) que además marca `activo = false` y compacta el orden dentro del módulo: las funcionalidades posteriores bajan una posición. Se rechaza si la funcionalidad tiene parámetros `Config` activos o catálogos asociados.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID de la funcionalidad de configuración.',
  })
  @ApiOkResponse({
    description: 'Funcionalidad eliminada (foto previa al borrado).',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: PATH,
        timestamp: '20/11/2026 10:30:00',
        message: 'Funcionalidad de configuración eliminada exitosamente',
        data: EJEMPLO_FUNCIONALIDAD,
        metadata: null,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'El id no es válido, no existe la funcionalidad, o tiene parámetros o catálogos asociados.',
  })
  remove(@Param('id', ParseGuidPipe) id: string) {
    return this.funcionalidadesService.remove(id);
  }
}