import {
  Body,
  Controller,
  Delete,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { GetUser } from 'src/common/decorators/get-user.decorator';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';
import { GuardarModuloDto } from '../dto';
import { UiModuloService } from '../services/ui-modulo.service';

@ApiTags('UI Admin · Módulos')
@ApiBearerAuth('jwt')
@Controller('ui/admin/modulos')
export class UiModuloController {
  constructor(private readonly moduloService: UiModuloService) {}

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR', 'MENU_CREAR')
  @ApiOperation({
    summary: 'Crear un módulo completo',
    description:
      'Crea en una sola transacción el menú, la pantalla, sus acciones, botones, filtros, cuerpos y columnas. Las referencias internas se envían como `clave`.',
  })
  @ApiCreatedResponse({ description: 'Módulo creado con sus identificadores.' })
  create(@Body() dto: GuardarModuloDto, @GetUser('id') usuarioId: string) {
    return this.moduloService.crear(dto, usuarioId);
  }

  @Put(':pantallaId')
  @RequirePermissions('UI_CONFIG_EDITAR', 'MENU_EDITAR')
  @ApiOperation({
    summary: 'Actualizar un módulo completo',
    description:
      'Reemplaza los hijos del módulo (botones, filtros, cuerpos y columnas). Los elementos que no vienen en el payload se desactivan lógicamente. Admite `version` para concurrencia optimista.',
  })
  @ApiParam({ name: 'pantallaId', format: 'uuid' })
  @ApiOkResponse({ description: 'Módulo actualizado.' })
  update(
    @Param('pantallaId', ParseGuidPipe) pantallaId: string,
    @Body() dto: GuardarModuloDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.moduloService.actualizar(pantallaId, dto, usuarioId);
  }

  @Delete(':pantallaId')
  @RequirePermissions('UI_CONFIG_ELIMINAR', 'MENU_ELIMINAR')
  @ApiOperation({
    summary: 'Eliminar (soft-delete) un módulo',
    description:
      'Desactiva la pantalla y todos sus hijos. El menú se conserva salvo que se envíe `eliminarMenu=true` y no tenga dependencias.',
  })
  @ApiParam({ name: 'pantallaId', format: 'uuid' })
  @ApiQuery({
    name: 'eliminarMenu',
    required: false,
    type: Boolean,
    description: 'Elimina también el menú asociado si no tiene dependencias.',
  })
  remove(
    @Param('pantallaId', ParseGuidPipe) pantallaId: string,
    @GetUser('id') usuarioId: string,
    @Query('eliminarMenu') eliminarMenu?: string,
  ) {
    return this.moduloService.eliminar(
      pantallaId,
      usuarioId,
      eliminarMenu === 'true' || eliminarMenu === '1',
    );
  }
}
