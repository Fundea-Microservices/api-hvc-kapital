import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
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
} from 'class-validator';
import { PaginationDto } from 'src/common';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

const toCodigo = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const toCodigoIcono = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

const CODIGO_REGEX = /^[A-Z0-9_]+$/;
const ICONO_REGEX = /^[a-z0-9-]+$/;

const MENSAJE_CODIGO =
  'Campo codigo solo admite letras, números y guiones bajos, sin espacios.';

// ─── Pantalla ────────────────────────────────────────────────────────────────

export const TIPOS_PANTALLA = ['GENERICA', 'ESPECIAL'] as const;
export const LAYOUTS_PANTALLA = [
  'CRUD_ESTANDAR',
  'DOS_PANELES',
  'SOLO_LECTURA',
  'FORMULARIO',
  'PESTANAS',
  'PERSONALIZADO',
] as const;

export class CreatePantallaDto {
  @ApiProperty({
    description: 'Código único entre pantallas vivas.',
    example: 'CONFIG_CATALOGOS',
    maxLength: 80,
  })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({
    description: 'UUID del menú/submenú asociado (relación 1:1).',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo menuId debe ser un UUID válido.' })
  menuId?: string | null;

  @ApiPropertyOptional({ enum: TIPOS_PANTALLA, default: 'GENERICA' })
  @IsOptional()
  @IsIn(TIPOS_PANTALLA, {
    message: 'Campo tipo no es válido.',
  })
  tipo?: 'GENERICA' | 'ESPECIAL';

  @ApiPropertyOptional({ enum: LAYOUTS_PANTALLA, default: 'CRUD_ESTANDAR' })
  @IsOptional()
  @IsIn(LAYOUTS_PANTALLA, {
    message: 'Campo layout no es válido.',
  })
  layout?: string;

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

  @ApiPropertyOptional({
    description: 'Ícono Lucide permitido.',
    maxLength: 80,
  })
  @IsOptional()
  @Transform(toCodigoIcono)
  @IsString()
  @MaxLength(80)
  @Matches(ICONO_REGEX, {
    message: 'Campo iconoOverride no es un ícono válido.',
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
  @IsInt({ message: 'Campo orden debe ser un entero.' })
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

export class UpdatePantallaDto extends PartialType(CreatePantallaDto) {}

// ─── Acción ──────────────────────────────────────────────────────────────────

export const TIPOS_ACCION = [
  'ABRIR_MODAL',
  'NAVEGAR',
  'DESCARGAR',
  'CAMBIAR_CUERPO',
  'EJECUTAR_ENDPOINT',
  'ALTERNAR_ESTADO',
  'CONFIRMAR_ELIMINACION',
] as const;

export const METODOS_HTTP = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

export class CreateAccionDto {
  @ApiProperty({ example: 'ABRIR_MODAL_CATALOGO', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string | null;

  @ApiProperty({ enum: TIPOS_ACCION })
  @IsIn(TIPOS_ACCION, {
    message: 'Campo tipo no es válido.',
  })
  tipo!: (typeof TIPOS_ACCION)[number];

  @ApiPropertyOptional({ enum: ['CLIENTE', 'SERVIDOR'], default: 'CLIENTE' })
  @IsOptional()
  @IsIn(['CLIENTE', 'SERVIDOR'], { message: 'Campo ejecucion no es válido.' })
  ejecucion?: 'CLIENTE' | 'SERVIDOR';

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  manejadorCodigo?: string | null;

  @ApiPropertyOptional({
    description: 'Endpoint destino (metadata, no se ejecuta aquí).',
    maxLength: 300,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  endpoint?: string | null;

  @ApiPropertyOptional({ enum: METODOS_HTTP })
  @IsOptional()
  @IsIn(METODOS_HTTP, {
    message: 'Campo metodoHttp no es válido.',
  })
  metodoHttp?: (typeof METODOS_HTTP)[number] | null;

  @ApiPropertyOptional({
    description: 'JSON serializado con parámetros de la acción.',
  })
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

export class UpdateAccionDto extends PartialType(CreateAccionDto) {}

// ─── Botón ───────────────────────────────────────────────────────────────────

export const VARIANTES_BOTON = [
  'PRIMARY',
  'SECONDARY',
  'ACCENT',
  'GOLD',
  'DANGER',
  'GHOST',
] as const;

export class CreateBotonDto {
  @ApiProperty({ description: 'UUID de la pantalla.' })
  @IsUUID(undefined, { message: 'Campo pantallaId debe ser un UUID válido.' })
  pantallaId!: string;

  @ApiPropertyOptional({
    description: 'UUID del cuerpo/pestaña al que pertenece el botón. Null = global.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo cuerpoId debe ser un UUID válido.' })
  cuerpoId?: string | null;

  @ApiProperty({ example: 'NUEVO', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Nuevo catálogo', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @Transform(toCodigoIcono)
  @IsString()
  @MaxLength(80)
  @Matches(ICONO_REGEX, { message: 'Campo icono no es un ícono válido.' })
  icono?: string | null;

  @ApiPropertyOptional({ enum: VARIANTES_BOTON, default: 'PRIMARY' })
  @IsOptional()
  @IsIn(VARIANTES_BOTON, {
    message: 'Campo variante no es válido.',
  })
  variante?: (typeof VARIANTES_BOTON)[number];

  @ApiProperty({ enum: ['CABECERA', 'FILA', 'MODAL'] })
  @IsIn(['CABECERA', 'FILA', 'MODAL'], {
    message: 'Campo ambito no es válido.',
  })
  ambito!: 'CABECERA' | 'FILA' | 'MODAL';

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orden?: number;

  @ApiProperty({ description: 'UUID de la acción.' })
  @IsUUID(undefined, { message: 'Campo accionId debe ser un UUID válido.' })
  accionId!: string;

  @ApiPropertyOptional({
    description: 'UUID del permiso que controla la visibilidad.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo permisoId debe ser un UUID válido.' })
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
    message: 'Campo visibleSiOperador no es válido.',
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

export class UpdateBotonDto extends PartialType(CreateBotonDto) {}

// ─── Filtro ──────────────────────────────────────────────────────────────────

export const TIPOS_CONTROL_FILTRO = [
  'SELECT',
  'SELECT_MULTIPLE',
  'TEXTO',
  'NUMERO',
  'BOOLEAN',
  'FECHA',
  'RANGO_FECHA',
] as const;

export const OPERADORES_FILTRO = [
  'EQ',
  'LIKE',
  'IN',
  'BETWEEN',
  'GTE',
  'LTE',
  'BOOLEAN',
] as const;

export const FUENTES_FILTRO = [
  'CATALOGO',
  'MODULO',
  'FUNCIONALIDAD',
  'ENDPOINT',
  'DEPENDIENTE',
] as const;

export class CreateFiltroDto {
  @ApiProperty({ description: 'UUID de la pantalla.' })
  @IsUUID(undefined, { message: 'Campo pantallaId debe ser un UUID válido.' })
  pantallaId!: string;

  @ApiPropertyOptional({
    description: 'UUID del cuerpo/pestaña al que pertenece el filtro. Null = global.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo cuerpoId debe ser un UUID válido.' })
  cuerpoId?: string | null;

  @ApiProperty({ example: 'BUSCAR', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Buscar', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiProperty({ enum: TIPOS_CONTROL_FILTRO })
  @IsIn(TIPOS_CONTROL_FILTRO, {
    message: 'Campo tipoControl no es válido.',
  })
  tipoControl!: (typeof TIPOS_CONTROL_FILTRO)[number];

  @ApiProperty({
    description: 'Parámetro enviado al endpoint de datos.',
    example: 'busqueda',
  })
  @IsString()
  @IsNotEmpty({ message: 'Campo campoQuery es obligatorio.' })
  @MaxLength(80)
  campoQuery!: string;

  @ApiPropertyOptional({ enum: OPERADORES_FILTRO, default: 'EQ' })
  @IsOptional()
  @IsIn(OPERADORES_FILTRO, {
    message: 'Campo operador no es válido.',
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
    message: 'Campo fuenteTipo no es válido.',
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
    description: 'UUID de otro filtro de la misma pantalla.',
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo dependerDeFiltroId debe ser un UUID válido.',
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

export class UpdateFiltroDto extends PartialType(CreateFiltroDto) {}

// ─── Cuerpo ──────────────────────────────────────────────────────────────────

export class CreateCuerpoDto {
  @ApiProperty({ description: 'UUID de la pantalla.' })
  @IsUUID(undefined, { message: 'Campo pantallaId debe ser un UUID válido.' })
  pantallaId!: string;

  @ApiProperty({ example: 'PRINCIPAL', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  titulo?: string | null;

  @ApiProperty({ enum: ['TABLA', 'COMPONENTE'] })
  @IsIn(['TABLA', 'COMPONENTE'], { message: 'Campo tipo no es válido.' })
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
    message: 'Campo metodoDatos no es válido.',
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

  @ApiPropertyOptional({ default: 'metadata.total', maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  campoTotal?: string | null;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  ordenPorDefecto?: string | null;

  @ApiPropertyOptional({
    description: 'JSON serializado con parámetros fijos de la consulta.',
  })
  @IsOptional()
  @IsString()
  paramsFijosJson?: string | null;

  @ApiPropertyOptional({
    description: 'UUID del permiso requerido para ver el cuerpo.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo permisoId debe ser un UUID válido.' })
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
}

export class UpdateCuerpoDto extends PartialType(CreateCuerpoDto) {}

// ─── Columna ─────────────────────────────────────────────────────────────────

export const ORIGENES_COLUMNA = [
  'INDICE',
  'CAMPO',
  'LOOKUP',
  'ACCIONES',
] as const;
export const TIPOS_DATO_COLUMNA = [
  'TEXTO',
  'NUMERO',
  'MONEDA',
  'FECHA',
  'BOOLEAN_SWITCH',
  'BADGE',
  'CODIGO',
  'ICONO',
] as const;

export class CreateColumnaDto {
  @ApiProperty({ description: 'UUID del cuerpo.' })
  @IsUUID(undefined, { message: 'Campo cuerpoId debe ser un UUID válido.' })
  cuerpoId!: string;

  @ApiProperty({ example: 'CODIGO', maxLength: 80 })
  @Transform(toCodigo)
  @IsString()
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(80)
  @Matches(CODIGO_REGEX, { message: MENSAJE_CODIGO })
  codigo!: string;

  @ApiProperty({ example: 'Código', maxLength: 120 })
  @IsString()
  @IsNotEmpty({ message: 'Campo etiqueta es obligatorio.' })
  @MaxLength(120)
  etiqueta!: string;

  @ApiProperty({ enum: ORIGENES_COLUMNA })
  @IsIn(ORIGENES_COLUMNA, {
    message: 'Campo origen no es válido.',
  })
  origen!: (typeof ORIGENES_COLUMNA)[number];

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  campoCodigo?: string | null;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  lookupRef?: string | null;

  @ApiPropertyOptional({ enum: TIPOS_DATO_COLUMNA, default: 'TEXTO' })
  @IsOptional()
  @IsIn(TIPOS_DATO_COLUMNA, {
    message: 'Campo tipoDato no es válido.',
  })
  tipoDato?: (typeof TIPOS_DATO_COLUMNA)[number];

  @ApiPropertyOptional({ enum: ['IZQ', 'CENTRO', 'DER'], default: 'IZQ' })
  @IsOptional()
  @IsIn(['IZQ', 'CENTRO', 'DER'], { message: 'Campo alineacion no es válido.' })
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

  @ApiPropertyOptional({
    description: 'UUID del permiso requerido para ver la columna.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo permisoId debe ser un UUID válido.' })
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

export class UpdateColumnaDto extends PartialType(CreateColumnaDto) {}

// ─── Ícono ───────────────────────────────────────────────────────────────────

export class CreateIconoDto {
  @ApiProperty({
    description: 'Nombre Lucide del ícono.',
    example: 'plus',
    maxLength: 80,
  })
  @Transform(toCodigoIcono)
  @IsString()
  @IsNotEmpty({ message: 'Campo nombre es obligatorio.' })
  @MaxLength(80)
  @Matches(ICONO_REGEX, {
    message: 'Campo nombre solo admite minúsculas, números y guiones.',
  })
  nombre!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;
}

export class UpdateIconoDto extends PartialType(CreateIconoDto) {}

// ─── Paginación ──────────────────────────────────────────────────────────────

export class PaginationUiConfigDto extends PaginationDto {
  @ApiPropertyOptional({
    description: 'Filtra botones, filtros o cuerpos por pantalla.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo pantallaId debe ser un UUID válido.' })
  pantallaId?: string;

  @ApiPropertyOptional({ description: 'Filtra columnas por cuerpo.' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo cuerpoId debe ser un UUID válido.' })
  cuerpoId?: string;

  @ApiPropertyOptional({ description: 'Filtra por estado operativo.' })
  @IsOptional()
  @IsBoolean()
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({ description: 'Filtra la bitácora por entidad UI.' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  entidad?: string;

  @ApiPropertyOptional({
    description: 'Filtra la bitácora por registro afectado.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  registroId?: string;
}
