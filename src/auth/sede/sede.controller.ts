import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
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
import { SedeService } from './sede.service';
import { CreateSedeDto, UpdateSedeDto } from './dto';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { AdminOnly } from 'src/common/decorators/admin.decorator';
import { AdminOnlyGuard } from 'src/common/guards/admin-only.guard';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';

@ApiTags('Sedes')
@ApiBearerAuth('jwt')
@Controller('auth/sedes')
export class SedeController {
  constructor(private readonly sedeService: SedeService) {}

  @Post()
  @RequirePermissions('SEDE_CREAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({
    summary: 'Crear una sede',
    description: 'Registra una nueva sede de la organización.',
  })
  @ApiCreatedResponse({
    description: 'Sede creada correctamente.',
    schema: {
      example: {
        success: true,
        statusCode: '201',
        path: 'auth/sedes',
        timestamp: '16/09/2026 10:30:00',
        message: 'Sede creada exitosamente',
        data: {
          id: 'uuid-sede',
          nombre: 'Sede Central',
          paisId: 'uuid-pais',
          departamentoId: 'uuid-departamento',
          municipioId: 'uuid-municipio',
          correoElectronico: 'sede.central@hvckapital.com',
          operadorAutorizado: null,
          telefono: '2333-4444',
          direccion: '6a avenida 12-34',
          central: false,
        },
        metadata: null,
      },
    },
  })
  @ApiResponse({ status: 400, description: 'El cuerpo enviado no es válido o la ubicación es incoherente.' })
  create(@Body() createDto: CreateSedeDto) {
    return this.sedeService.create(createDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Listar sedes',
    description: 'Devuelve las sedes de forma paginada con país, departamento y municipio.',
  })
  @ApiOkResponse({
    description: 'Listado de sedes.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: 'auth/sedes',
        message: 'Sedes listadas correctamente',
        data: [
          {
            id: 'uuid-1',
            nombre: 'Sede Central',
            paisId: 'uuid-pais',
            departamentoId: 'uuid-departamento',
            municipioId: 'uuid-municipio',
            pais: { id: 'uuid-pais', codigo: 'GT', nombre: 'Guatemala' },
            departamento: { id: 'uuid-departamento', codigo: 'CGT', nombre: 'Ciudad de Guatemala' },
            municipio: { id: 'uuid-municipio', codigo: 'GT-CGT-01', nombre: 'Guatemala' },
            central: false,
          },
        ],
        metadata: { total: 1, page: 1, limit: 10 },
      },
    },
  })
  findAll(@Query() paginationDto: PaginationDto) {
    return this.sedeService.findAll(paginationDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar una sede por su UUID' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID de la sede.' })
  @ApiOkResponse({
    description: 'Sede encontrada.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: 'auth/sedes',
        message: 'Sede encontrada',
        data: {
          id: 'uuid-sede',
          nombre: 'Sede Central',
          pais: { id: 'uuid-pais', codigo: 'GT', nombre: 'Guatemala' },
          departamento: { id: 'uuid-departamento', codigo: 'CGT', nombre: 'Ciudad de Guatemala' },
          municipio: { id: 'uuid-municipio', codigo: 'GT-CGT-01', nombre: 'Guatemala' },
          correoElectronico: 'sede.central@hvckapital.com',
          operadorAutorizado: null,
          telefono: '2333-4444',
          direccion: '6a avenida 12-34',
          central: false,
        },
        metadata: null,
      },
    },
  })
  @ApiResponse({ status: 400, description: 'El id no es un UUID válido.' })
  @ApiResponse({ status: 404, description: 'No existe una sede con ese id.' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.sedeService.findOne(id);
  }

  @Put(':id')
  @RequirePermissions('SEDE_EDITAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({ summary: 'Actualizar una sede' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID de la sede.' })
  @ApiOkResponse({
    description: 'Sede actualizada.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: 'auth/sedes',
        message: 'Sede actualizada correctamente',
        data: {
          id: 'uuid-sede',
          nombre: 'Sede Central Actualizada',
          paisId: 'uuid-pais',
          departamentoId: 'uuid-departamento',
          municipioId: 'uuid-municipio',
          operadorAutorizado: null,
        },
        metadata: null,
      },
    },
  })
  @ApiResponse({ status: 404, description: 'No existe una sede con ese id.' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() updateDto: UpdateSedeDto,
  ) {
    return this.sedeService.update(id, updateDto);
  }

  @Delete(':id')
  @RequirePermissions('SEDE_ELIMINAR')
  @AdminOnly()
  @UseGuards(AdminOnlyGuard)
  @ApiOperation({ summary: 'Eliminar una sede' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID de la sede.' })
  @ApiOkResponse({
    description: 'Sede eliminada.',
    schema: {
      example: {
        success: true,
        statusCode: '200',
        path: 'auth/sedes',
        message: 'Sede eliminada exitosamente',
        data: null,
        metadata: null,
      },
    },
  })
  @ApiResponse({ status: 404, description: 'No existe una sede con ese id.' })
  remove(@Param('id', ParseGuidPipe) id: string) {
    return this.sedeService.remove(id);
  }
}
