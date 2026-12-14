import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { GetUser } from 'src/common/decorators/get-user.decorator';
import { RequirePermissions } from 'src/common/decorators/permissions.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';
import {
  CreateAccionDto,
  CreateBotonDto,
  CreateColumnaDto,
  CreateCuerpoDto,
  CreateFiltroDto,
  CreateIconoDto,
  CreatePantallaDto,
  PaginationUiConfigDto,
  UpdateAccionDto,
  UpdateBotonDto,
  UpdateColumnaDto,
  UpdateCuerpoDto,
  UpdateFiltroDto,
  UpdateIconoDto,
  UpdatePantallaDto,
} from '../dto';
import { UiAdminService } from '../services/ui-admin.service';

@ApiTags('UI Admin · Pantallas')
@ApiBearerAuth('jwt')
@Controller('ui/admin/pantallas')
export class UiPantallaAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar pantallas configuradas' })
  @ApiOkResponse({ description: 'Listado paginado de pantallas.' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('pantallas', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar una pantalla por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('pantallas', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({
    summary: 'Crear una pantalla',
    description:
      'Valida ícono, unicidad de código/menú y que `componenteCodigo` exista cuando `tipo = ESPECIAL`. Registra bitácora e incrementa la versión UI.',
  })
  create(@Body() dto: CreatePantallaDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('pantallas', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar una pantalla' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdatePantallaDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('pantallas', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({
    summary: 'Eliminar (soft-delete) una pantalla',
    description: 'Se rechaza si tiene botones, filtros o cuerpos dependientes.',
  })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('pantallas', id, usuarioId);
  }
}

@ApiTags('UI Admin · Acciones')
@ApiBearerAuth('jwt')
@Controller('ui/admin/acciones')
export class UiAccionAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar acciones configuradas' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('acciones', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar una acción por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('acciones', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({
    summary: 'Crear una acción',
    description:
      '`ejecucion = SERVIDOR` solo almacena metadata. Valida JSON de parámetros y consistencia de endpoint/método.',
  })
  create(@Body() dto: CreateAccionDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('acciones', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar una acción' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdateAccionDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('acciones', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({ summary: 'Eliminar (soft-delete) una acción' })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('acciones', id, usuarioId);
  }
}

@ApiTags('UI Admin · Botones')
@ApiBearerAuth('jwt')
@Controller('ui/admin/botones')
export class UiBotonAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar botones (filtrable por pantallaId)' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('botones', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar un botón por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('botones', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({ summary: 'Crear un botón' })
  create(@Body() dto: CreateBotonDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('botones', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar un botón' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdateBotonDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('botones', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({ summary: 'Eliminar (soft-delete) un botón' })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('botones', id, usuarioId);
  }
}

@ApiTags('UI Admin · Filtros')
@ApiBearerAuth('jwt')
@Controller('ui/admin/filtros')
export class UiFiltroAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar filtros (filtrable por pantallaId)' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('filtros', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar un filtro por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('filtros', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({
    summary: 'Crear un filtro',
    description:
      'Valida que `dependerDeFiltroId` pertenezca a la misma pantalla y que no genere ciclos.',
  })
  create(@Body() dto: CreateFiltroDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('filtros', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar un filtro' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdateFiltroDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('filtros', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({ summary: 'Eliminar (soft-delete) un filtro' })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('filtros', id, usuarioId);
  }
}

@ApiTags('UI Admin · Cuerpos')
@ApiBearerAuth('jwt')
@Controller('ui/admin/cuerpos')
export class UiCuerpoAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar cuerpos (filtrable por pantallaId)' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('cuerpos', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar un cuerpo por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('cuerpos', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({
    summary: 'Crear un cuerpo',
    description:
      'Una pantalla admite varios cuerpos. TABLA exige `endpointDatos`; COMPONENTE exige `componenteCodigo`.',
  })
  create(@Body() dto: CreateCuerpoDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('cuerpos', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar un cuerpo' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdateCuerpoDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('cuerpos', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({ summary: 'Eliminar (soft-delete) un cuerpo' })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('cuerpos', id, usuarioId);
  }
}

@ApiTags('UI Admin · Columnas')
@ApiBearerAuth('jwt')
@Controller('ui/admin/columnas')
export class UiTablaColumnaAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar columnas (filtrable por cuerpoId)' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('columnas', paginationDto);
  }

  @Get(':id')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar una columna por UUID' })
  findOne(@Param('id', ParseGuidPipe) id: string) {
    return this.adminService.findOne('columnas', id);
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({ summary: 'Crear una columna de tabla' })
  create(@Body() dto: CreateColumnaDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('columnas', dto, usuarioId);
  }

  @Patch(':id')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({ summary: 'Actualizar una columna de tabla' })
  update(
    @Param('id', ParseGuidPipe) id: string,
    @Body() dto: UpdateColumnaDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update('columnas', id, dto, usuarioId);
  }

  @Delete(':id')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({ summary: 'Eliminar (soft-delete) una columna' })
  remove(
    @Param('id', ParseGuidPipe) id: string,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.remove('columnas', id, usuarioId);
  }
}

@ApiTags('UI Admin · Íconos')
@ApiBearerAuth('jwt')
@Controller('ui/admin/iconos')
export class UiIconoAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Listar la whitelist de íconos permitidos' })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAll('iconos', paginationDto);
  }

  @Get(':nombre')
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({ summary: 'Consultar un ícono permitido' })
  findOne(@Param('nombre') nombre: string) {
    return this.adminService.findOne('iconos', nombre.toLowerCase());
  }

  @Post()
  @RequirePermissions('UI_CONFIG_CREAR')
  @ApiOperation({ summary: 'Registrar un ícono permitido' })
  create(@Body() dto: CreateIconoDto, @GetUser('id') usuarioId: string) {
    return this.adminService.create('iconos', dto, usuarioId);
  }

  @Patch(':nombre')
  @RequirePermissions('UI_CONFIG_EDITAR')
  @ApiOperation({
    summary: 'Activar/desactivar un ícono',
    description: 'El nombre del ícono no puede renombrarse.',
  })
  update(
    @Param('nombre') nombre: string,
    @Body() dto: UpdateIconoDto,
    @GetUser('id') usuarioId: string,
  ) {
    return this.adminService.update(
      'iconos',
      nombre.toLowerCase(),
      dto,
      usuarioId,
    );
  }

  @Delete(':nombre')
  @RequirePermissions('UI_CONFIG_ELIMINAR')
  @ApiOperation({
    summary: 'Eliminar un ícono permitido',
    description: 'Se rechaza si está en uso por una pantalla o un botón.',
  })
  remove(@Param('nombre') nombre: string, @GetUser('id') usuarioId: string) {
    return this.adminService.remove('iconos', nombre.toLowerCase(), usuarioId);
  }
}

@ApiTags('UI Admin · Bitácora')
@ApiBearerAuth('jwt')
@Controller('ui/admin/bitacora')
export class UiBitacoraAdminController {
  constructor(private readonly adminService: UiAdminService) {}

  @Get()
  @RequirePermissions('UI_CONFIG_LEER')
  @ApiOperation({
    summary: 'Consultar la bitácora de configuración UI',
    description:
      'Listado de solo lectura, ordenado por `created_at DESC`. Registra el usuario solicitante.',
  })
  findAll(@Query() paginationDto: PaginationUiConfigDto) {
    return this.adminService.findAllBitacora(paginationDto);
  }
}
