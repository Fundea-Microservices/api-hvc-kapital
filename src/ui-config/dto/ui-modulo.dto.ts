import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { toBoolean } from 'src/common/transformers/boolean.transformer';
import {
  FUENTES_FILTRO,
  LAYOUTS_PANTALLA,
  METODOS_HTTP,
  OPERADORES_FILTRO,
  ORIGENES_COLUMNA,
  TIPOS_ACCION,
  TIPOS_CONTROL_FILTRO,
  TIPOS_DATO_COLUMNA,
  TIPOS_PANTALLA,
  VARIANTES_BOTON,
} from './ui-admin.dto';

const toCodigo = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const toCodigoIcono = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const CODIGO_REGEX = /^[A-Z0-9_]+$/;
const ICONO_REGEX = /^[a-z0-9-]+$/;

const MENSAJE_CODIGO =
  'Campo codigo solo admite letras, números y guiones bajos, sin espacios.';

const LIMITES = {
  acciones: 20,
  botones: 50,
  filtros: 20,
  cuerpos: 10,
  columnas: 100,
} as const;

// ─── Menú ────────────────────────────────────────────────────────────────────

export class ModuloMenuDto {
  @ApiProperty({ example: 'Catálogos', maxLength: 30 })
  @IsString()
  @IsNotEmpty({ message: 'Campo menu.label es obligatorio.' })
  @MaxLength(30)
  label!: string;

  @ApiProperty({ example: 'Catálogos maestros del sistema', maxLength: 255 })
  @IsString()
  @IsNotEmpty({ message: 'Campo menu.descripcion es obligatorio.' })
  @MaxLength(255)
  descripcion!: string;

  @ApiProperty({ example: '/config/catalogos', maxLength: 200 })
  @IsString()
  @IsNotEmpty({ message: 'Campo menu.pathWeb es obligatorio.' })
  @MaxLength(200)
  pathWeb!: string;

  @ApiProperty({ example: '/config/catalogos', maxLength: 200 })
  @IsString()
  @IsNotEmpty({ message: 'Campo menu.pathApp es obligatorio.' })
  @MaxLength(200)
  pathApp!: string;

  @ApiProperty({ example: 'library-big', maxLength: 80 })
  @IsString()
  @IsNotEmpty({ message: 'Campo menu.icono es obligatorio.' })
  @MaxLength(80)
  @Transform(toCodigoIcono)
  @Matches(ICONO_REGEX, {
    message: 'Campo menu.icono no es un ícono válido.',
  })
  icono!: string;

  @ApiPropertyOptional({ example: 'black', default: 'black', maxLength: 30 })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  color?: string;

  @ApiPropertyOptional({
    description: 'Indica si es un menú principal (sin padre).',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  principal?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({
    description: 'UUID del menú padre.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo menu.parentMenuId debe ser un UUID válido.',
  })
  parentMenuId?: string | null;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Campo menu.orden debe ser un entero.' })
  @Min(0)
  orden?: number;
}

// ─── Pantalla ────────────────────────────────────────────────────────────────

export class ModuloPantallaDto {
  @ApiProperty({ example: 'CONFIG_CATALOGOS', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo pantalla.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({ enum: TIPOS_PANTALLA, default: 'GENERICA' })
  @IsOptional()
  @IsIn(TIPOS_PANTALLA, { message: 'Campo pantalla.tipo no es válido.' })
  tipo?: 'GENERICA' | 'ESPECIAL';

  @ApiPropertyOptional({ enum: LAYOUTS_PANTALLA, default: 'CRUD_ESTANDAR' })
  @IsOptional()
  @IsIn(LAYOUTS_PANTALLA, { message: 'Campo pantalla.layout no es válido.' })
  layout?: (typeof LAYOUTS_PANTALLA)[number];

  @ApiPropertyOptional({
    description: 'Obligatorio cuando tipo = ESPECIAL.',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  componenteCodigo?: string | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  tituloOverride?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(toCodigoIcono)
  @IsString()
  @MaxLength(80)
  @Matches(ICONO_REGEX, {
    message: 'Campo pantalla.iconoOverride no es un ícono válido.',
  })
  iconoOverride?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  mostrarBreadcrumb?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  mostrarEncabezado?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  mostrarFiltros?: boolean;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  visible?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

// ─── Acción ──────────────────────────────────────────────────────────────────

export class ModuloAccionDto {
  @ApiPropertyOptional({
    description: 'Clave temporal para referencias dentro del payload.',
    maxLength: 60,
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  clave?: string;

  @ApiPropertyOptional({
    description: 'UUID de una acción existente (solo en PUT).',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo accion.id debe ser un UUID válido.' })
  id?: string;

  @ApiProperty({ example: 'CAT_CREAR', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo accion.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string | null;

  @ApiProperty({ enum: TIPOS_ACCION })
  @IsIn(TIPOS_ACCION, { message: 'Campo accion.tipo no es válido.' })
  tipo!: (typeof TIPOS_ACCION)[number];

  @ApiPropertyOptional({ enum: ['CLIENTE', 'SERVIDOR'], default: 'CLIENTE' })
  @IsOptional()
  @IsIn(['CLIENTE', 'SERVIDOR'], {
    message: 'Campo accion.ejecucion no es válido.',
  })
  ejecucion?: 'CLIENTE' | 'SERVIDOR';

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  manejadorCodigo?: string | null;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  endpoint?: string | null;

  @ApiPropertyOptional({ enum: METODOS_HTTP })
  @IsOptional()
  @IsIn(METODOS_HTTP, {
    message: 'Campo accion.metodoHttp no es válido.',
  })
  metodoHttp?: (typeof METODOS_HTTP)[number] | null;

  @ApiPropertyOptional({ description: 'JSON serializado de parámetros.' })
  @IsOptional()
  @IsString()
  parametrosJson?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  requiereConfirmacion?: boolean;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  confirmacionTitulo?: string | null;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  confirmacionTexto?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

// ─── Botón ───────────────────────────────────────────────────────────────────

export class ModuloBotonDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  clave?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo boton.id debe ser un UUID válido.' })
  id?: string;

  @ApiPropertyOptional({
    description: 'UUID del cuerpo/pestaña del botón. Null = global.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo boton.cuerpoId debe ser un UUID válido.',
  })
  cuerpoId?: string | null;

  @ApiProperty({ example: 'CAT_NUEVO', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo boton.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Nuevo catálogo', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo boton.etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(toCodigoIcono)
  @IsString()
  @MaxLength(80)
  @Matches(ICONO_REGEX, { message: 'Campo boton.icono no es un ícono válido.' })
  icono?: string | null;

  @ApiPropertyOptional({ enum: VARIANTES_BOTON, default: 'PRIMARY' })
  @IsOptional()
  @IsIn(VARIANTES_BOTON, {
    message: 'Campo boton.variante no es válido.',
  })
  variante?: (typeof VARIANTES_BOTON)[number];

  @ApiProperty({ enum: ['CABECERA', 'FILA', 'MODAL'] })
  @IsIn(['CABECERA', 'FILA', 'MODAL'], {
    message: 'Campo boton.ambito no es válido.',
  })
  ambito!: 'CABECERA' | 'FILA' | 'MODAL';

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiPropertyOptional({
    description:
      'Clave de la acción definida en `acciones` (creación) o acción existente.',
    maxLength: 60,
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  accionClave?: string;

  @ApiPropertyOptional({ description: 'UUID de una acción existente.' })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo boton.accionId debe ser un UUID válido.',
  })
  accionId?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo boton.permisoId debe ser un UUID válido.',
  })
  permisoId?: string | null;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  tooltip?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  visibleSiCampo?: string | null;

  @ApiPropertyOptional({ enum: ['EQ', 'NEQ', 'IN', 'TRUE', 'FALSE'] })
  @IsOptional()
  @IsIn(['EQ', 'NEQ', 'IN', 'TRUE', 'FALSE'], {
    message: 'Campo boton.visibleSiOperador no es válido.',
  })
  visibleSiOperador?: 'EQ' | 'NEQ' | 'IN' | 'TRUE' | 'FALSE' | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  visibleSiValor?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  soloEscritorio?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  visible?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

// ─── Filtro ──────────────────────────────────────────────────────────────────

export class ModuloFiltroDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  clave?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo filtro.id debe ser un UUID válido.' })
  id?: string;

  @ApiPropertyOptional({
    description: 'UUID del cuerpo/pestaña del filtro. Null = global.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo filtro.cuerpoId debe ser un UUID válido.',
  })
  cuerpoId?: string | null;

  @ApiProperty({ example: 'BUSCAR', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo filtro.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Buscar', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo filtro.etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiProperty({ enum: TIPOS_CONTROL_FILTRO })
  @IsIn(TIPOS_CONTROL_FILTRO, {
    message: 'Campo filtro.tipoControl no es válido.',
  })
  tipoControl!: (typeof TIPOS_CONTROL_FILTRO)[number];

  @ApiProperty({ example: 'busqueda', maxLength: 80 })
  @IsString()
  @IsNotEmpty({ message: 'Campo filtro.campoQuery es obligatorio.' })
  @MaxLength(80)
  campoQuery!: string;

  @ApiPropertyOptional({ enum: OPERADORES_FILTRO, default: 'EQ' })
  @IsOptional()
  @IsIn(OPERADORES_FILTRO, {
    message: 'Campo filtro.operador no es válido.',
  })
  operador?: (typeof OPERADORES_FILTRO)[number];

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  anchoPx?: number | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  placeholder?: string | null;

  @ApiProperty({ enum: FUENTES_FILTRO })
  @IsIn(FUENTES_FILTRO, {
    message: 'Campo filtro.fuenteTipo no es válido.',
  })
  fuenteTipo!: (typeof FUENTES_FILTRO)[number];

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  fuenteRef?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  fuenteValorCampo?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  fuenteTextoCampo?: string | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  valorPorDefecto?: string | null;

  @ApiPropertyOptional({
    description: 'Clave de otro filtro del mismo payload del que depende.',
    maxLength: 60,
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  dependerDeClave?: string | null;

  @ApiPropertyOptional({
    description: 'UUID de un filtro existente del que depende (solo en PUT).',
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo filtro.dependerDeFiltroId debe ser un UUID válido.',
  })
  dependerDeFiltroId?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  limpiarSiNoCoincide?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  visible?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

// ─── Columna ─────────────────────────────────────────────────────────────────

export class ModuloColumnaDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  clave?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo columna.id debe ser un UUID válido.' })
  id?: string;

  @ApiProperty({ example: 'NOMBRE', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo columna.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Nombre', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo columna.etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiProperty({ enum: ORIGENES_COLUMNA })
  @IsIn(ORIGENES_COLUMNA, {
    message: 'Campo columna.origen no es válido.',
  })
  origen!: (typeof ORIGENES_COLUMNA)[number];

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  campoCodigo?: string | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  lookupRef?: string | null;

  @ApiPropertyOptional({ enum: TIPOS_DATO_COLUMNA, default: 'TEXTO' })
  @IsOptional()
  @IsIn(TIPOS_DATO_COLUMNA, {
    message: 'Campo columna.tipoDato no es válido.',
  })
  tipoDato?: (typeof TIPOS_DATO_COLUMNA)[number];

  @ApiPropertyOptional({ enum: ['IZQ', 'CENTRO', 'DER'], default: 'IZQ' })
  @IsOptional()
  @IsIn(['IZQ', 'CENTRO', 'DER'], {
    message: 'Campo columna.alineacion no es válido.',
  })
  alineacion?: 'IZQ' | 'CENTRO' | 'DER';

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  anchoPx?: number | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  formateadorCodigo?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  visible?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo columna.permisoId debe ser un UUID válido.',
  })
  permisoId?: string | null;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

// ─── Cuerpo ──────────────────────────────────────────────────────────────────

export class ModuloCuerpoDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  clave?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo cuerpo.id debe ser un UUID válido.' })
  id?: string;

  @ApiProperty({ example: 'CATALOGOS_TABLA', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo cuerpo.codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  titulo?: string | null;

  @ApiProperty({ enum: ['TABLA', 'COMPONENTE'] })
  @IsIn(['TABLA', 'COMPONENTE'], {
    message: 'Campo cuerpo.tipo no es válido.',
  })
  tipo!: 'TABLA' | 'COMPONENTE';

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  componenteCodigo?: string | null;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  endpointDatos?: string | null;

  @ApiPropertyOptional({ enum: METODOS_HTTP })
  @IsOptional()
  @IsIn(METODOS_HTTP, {
    message: 'Campo cuerpo.metodoDatos no es válido.',
  })
  metodoDatos?: (typeof METODOS_HTTP)[number] | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  paginado?: boolean;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  campoIdFila?: string | null;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  campoTotal?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ordenPorDefecto?: string | null;

  @ApiPropertyOptional({ description: 'JSON serializado de parámetros fijos.' })
  @IsOptional()
  @IsString()
  paramsFijosJson?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo cuerpo.permisoId debe ser un UUID válido.',
  })
  permisoId?: string | null;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  esPredeterminado?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  visible?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({ type: [ModuloColumnaDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(LIMITES.columnas)
  @ValidateNested({ each: true })
  @Type(() => ModuloColumnaDto)
  columnas?: ModuloColumnaDto[];
}

// ─── Módulo completo ─────────────────────────────────────────────────────────

export class GuardarModuloDto {
  @ApiPropertyOptional({ type: ModuloMenuDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ModuloMenuDto)
  menu?: ModuloMenuDto;

  @ApiPropertyOptional({
    description:
      'UUID de un menú ya existente. Alternativo a `menu` en la creación.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo menuId debe ser un UUID válido.' })
  menuId?: string;

  @ApiProperty({ type: ModuloPantallaDto })
  @ValidateNested()
  @Type(() => ModuloPantallaDto)
  pantalla!: ModuloPantallaDto;

  @ApiPropertyOptional({ type: [ModuloAccionDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(LIMITES.acciones)
  @ValidateNested({ each: true })
  @Type(() => ModuloAccionDto)
  acciones?: ModuloAccionDto[];

  @ApiPropertyOptional({ type: [ModuloBotonDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(LIMITES.botones)
  @ValidateNested({ each: true })
  @Type(() => ModuloBotonDto)
  botones?: ModuloBotonDto[];

  @ApiPropertyOptional({ type: [ModuloFiltroDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(LIMITES.filtros)
  @ValidateNested({ each: true })
  @Type(() => ModuloFiltroDto)
  filtros?: ModuloFiltroDto[];

  @ApiPropertyOptional({ type: [ModuloCuerpoDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(LIMITES.cuerpos)
  @ValidateNested({ each: true })
  @Type(() => ModuloCuerpoDto)
  cuerpos?: ModuloCuerpoDto[];

  @ApiPropertyOptional({
    description:
      'Versión actual de la pantalla (concurrencia optimista). Solo en PUT.',
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version?: number;
}
