import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsStrongPassword,
  MinLength
} from 'class-validator';
import { IsGuid } from 'src/common/validators/is-guid.decorator';

/**
 * Valores permitidos para el campo metodoAutenticacion.
 * Se valida en DTOs (no en la entidad) porque SQL Server no soporta enums nativos.
 */
export enum MetodoAutenticacionEnum {
  LOCAL = 'Local',
  ACTIVE_DIRECTORY = 'ActiveDirectory',
  POR_DEFECTO = 'PorDefecto', // Solo para uso interno, no se permite en DTOs
}  /**
 * Arreglo auxiliar para usar con @IsIn() como alternativa a @IsEnum().
 * Útil cuando se desea un mensaje de error más personalizado.
 */
export const METODOS_AUTENTICACION_PERMITIDOS: readonly string[] = [
  MetodoAutenticacionEnum.LOCAL,
  MetodoAutenticacionEnum.ACTIVE_DIRECTORY,
  MetodoAutenticacionEnum.POR_DEFECTO,
] as const;

export class CreateUsuarioDto {
  @ApiPropertyOptional({
    description:
      'Nombre completo ya armado. Si se omite, se compone a partir de nombres y apellidos.',
    example: 'Juan Carlos Pérez López',
  })
  @IsString({ message: 'El campo nombreCompleto debe ser una cadena de texto' })
  @IsOptional()
  nombreCompleto?: string;

  @ApiProperty({
    description: 'Primer nombre. Se normaliza a capitalización inicial.',
    example: 'Juan',
  })
  @IsString({ message: 'El campo nombre1 debe ser una cadena de texto' })
  @Transform(({ value }) => capitalizeFirstLetter(value))
  nombre1!: string;

  @ApiPropertyOptional({ description: 'Segundo nombre.', example: 'Carlos' })
  @IsString({ message: 'El campo nombre2 debe ser una cadena de texto' })
  @IsOptional()
  @Transform(({ value }) => (value ? capitalizeFirstLetter(value) : value))
  nombre2?: string;

  @ApiPropertyOptional({ description: 'Tercer nombre.', example: 'Andrés' })
  @IsString({ message: 'El campo nombre3 debe ser una cadena de texto' })
  @IsOptional()
  @Transform(({ value }) => (value ? capitalizeFirstLetter(value) : value))
  nombre3?: string;

  @ApiProperty({
    description: 'Primer apellido. Se normaliza a capitalización inicial.',
    example: 'Pérez',
  })
  @IsString({ message: 'El campo apellido1 debe ser una cadena de texto' })
  @Transform(({ value }) => capitalizeFirstLetter(value))
  apellido1!: string;

  @ApiPropertyOptional({ description: 'Segundo apellido.', example: 'López' })
  @IsString({ message: 'El campo apellido2 debe ser una cadena de texto' })
  @IsOptional()
  @Transform(({ value }) => (value ? capitalizeFirstLetter(value) : value))
  apellido2?: string;

  @ApiPropertyOptional({
    description: 'Apellido de casada u otro tercer apellido.',
    example: 'de Morales',
  })
  @IsString({ message: 'El campo apellido3 debe ser una cadena de texto' })
  @IsOptional()
  @Transform(({ value }) => (value ? capitalizeFirstLetter(value) : value))
  apellido3?: string;

  @ApiPropertyOptional({
    description: 'Número del documento de identificación.',
    example: '1234567890101',
  })
  @IsString({ message: 'El campo documento debe ser una cadena de texto' })
  @IsOptional()
  documento?: string;

    @ApiPropertyOptional({
    description:
      'Clase de documento presentado.',
    example: 'DPI',
  })
  @IsString({ message: 'El campo tipoDocumento debe ser una cadena de texto' })
  @IsOptional()
  tipoDocumento?: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo SEXO.',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo sexoId debe ser un UUID válido' })
  @IsOptional()
  sexoId?: string;

  @ApiPropertyOptional({
    description: 'Número de identificación tributaria (NIT).',
    example: '1234567-8',
  })
  @IsString({ message: 'El campo identificacionTributaria debe ser una cadena de texto' })
  @IsOptional()
  identificacionTributaria?: string;

  @ApiPropertyOptional({
    description: 'Fecha de nacimiento (YYYY-MM-DD).',
    example: '1990-05-20',
  })
  @IsDateString({}, { message: 'El campo fechaNacimiento debe ser una fecha válida (YYYY-MM-DD)' })
  @IsOptional()
  fechaNacimiento?: string;

  @ApiPropertyOptional({
    description: 'Dirección de residencia.',
    example: '5a Avenida 10-20, Zona 1',
  })
  @IsString({ message: 'El campo direccion debe ser una cadena de texto' })
  @IsOptional()
  direccion?: string;

  @ApiPropertyOptional({
    description: 'Código de empleado.',
    example: 'EMP-001',
  })
  @IsString({ message: 'El campo codigoEmpleado debe ser una cadena de texto' })
  @IsOptional()
  codigoEmpleado?: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo AREA_UNIDAD.',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo areaId debe ser un UUID válido' })
  @IsOptional()
  areaId?: string;

  @ApiPropertyOptional({
    description: 'Fecha de ingreso (YYYY-MM-DD).',
    example: '2026-12-16',
  })
  @IsDateString({}, { message: 'El campo fechaIngreso debe ser una fecha válida (YYYY-MM-DD)' })
  @IsOptional()
  fechaIngreso?: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo PAIS.',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo paisId debe ser un UUID válido' })
  @IsOptional()
  paisId?: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo DEPARTAMENTO.',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo departamentoId debe ser un UUID válido' })
  @IsOptional()
  departamentoId?: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo MUNICIPIO.',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo municipioId debe ser un UUID válido' })
  @IsOptional()
  municipioId?: string;

  @ApiProperty({
    description:
      'Nombre de usuario para iniciar sesión. Se guarda siempre en minúsculas.',
    example: 'jperez',
  })
  @IsString({ message: 'El campo userName debe ser una cadena de texto' })
  @Transform(({ value }) => value?.toLowerCase())
  userName!: string;

  @ApiProperty({
    description: 'Correo electrónico del usuario.',
    example: 'jperez@fundea.org.gt',
    format: 'email',
  })
  @IsString({
    message:
      'El campo correo debe ser una dirección de correo electrónico válida',
  })
  @IsEmail()
  correo!: string;

  @ApiPropertyOptional({
    description:
      'Contraseña inicial. Si se omite, el usuario queda sin clave hasta que un administrador la asigne.',
    example: 'Temporal!2026',
    format: 'password',
  })
  @IsString({ message: 'El campo clave debe ser una cadena de texto' })
  @IsStrongPassword(
     {minLength: 6, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1},
     {
       message:
         'El campo contraseña no cumple con los requisitos de seguridad. Require al menos una mayúscula, una minúscula, un número y un símbolo.',
     },
  )
  @MinLength(6, { message: 'El campo clave debe tener al menos 6 caracteres' })
  @IsOptional()
  clave?: string;

  @ApiPropertyOptional({
    description: 'UUID del puesto asignado.',
    example: '550e8400-e29b-41d4-a716-446655440002',
    format: 'uuid',
  })
  @IsOptional()
  @IsGuid({ message: 'El campo puestoId debe ser un UUID válido' })
  puestoId?: string;

  @ApiProperty({
    description: 'UUID del rol asignado (o el string "Por Defecto"). Determina los permisos del usuario.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsGuid({ message: 'El campo rolId debe ser un UUID válido' })
  rolId!: string;

  @ApiPropertyOptional({
    description: 'Fecha del último cambio de contraseña, en UTC.',
    example: '2026-08-17T15:59:52.000Z',
    type: Date,
  })
  @IsDate({ message: 'El campo lastPasswordUpdate debe ser una fecha válida' })
  @IsOptional()
  lastPasswordUpdate?: Date;

  @ApiPropertyOptional({
    description: 'URL de la fotografía de perfil.',
    example: 'https://cdn.hvckapital.com/perfiles/jperez.jpg',
  })
  @IsString({ message: 'El campo fotoUrl debe ser una cadena de texto' })
  @IsOptional()
  fotoUrl?: string;

  @ApiPropertyOptional({
    description: 'Huella digital registrada para autenticación biométrica.',
  })
  @IsString({ message: 'El campo huella debe ser una cadena de texto' })
  @IsOptional()
  huella?: string;

  @ApiPropertyOptional({
    description: 'Número de teléfono del usuario.',
    example: '+502 5555 1234',
    maxLength: 20,
  })
  @IsString({ message: 'El campo telefono debe ser una cadena de texto' })
  @IsOptional()
  telefono?: string;

  @ApiPropertyOptional({
    description: 'Método de autenticación del usuario. Valores permitidos: Local, ActiveDirectory o Por Defecto.',
    example: MetodoAutenticacionEnum.LOCAL,
    default: MetodoAutenticacionEnum.LOCAL,
    enum: MetodoAutenticacionEnum,
    maxLength: 50,
  })
  @IsString({ message: 'El campo metodoAutenticacion debe ser una cadena de texto' })
  @IsIn(METODOS_AUTENTICACION_PERMITIDOS, {
    message: 'El campo metodoAutenticacion solo permite los valores: Local, ActiveDirectory',
  })
  @IsOptional()
  metodoAutenticacion?: string;

  @ApiPropertyOptional({
    description:
      'Código de autorización personal del usuario (PIN). Se usa como mecanismo de doble verificación para acciones sensibles. Debe ser único entre usuarios.',
    example: '1234',
    minLength: 1,
    maxLength: 10,
  })
  @IsString({ message: 'El campo auth_code debe ser una cadena de texto' })
  @IsOptional()
  auth_code?: string;

  @ApiPropertyOptional({
    description:
      'Indica si el usuario tiene la capacidad de autorizar acciones de otros usuarios que lo requieran.',
    example: false,
    default: false,
  })
  @IsBoolean({ message: 'El campo autoriza debe ser un valor booleano' })
  @IsOptional()
  autoriza?: boolean;

  @ApiPropertyOptional({
    description: 'Indica si la cuenta está habilitada.',
    example: true,
    default: true,
  })
  @IsBoolean({ message: 'El campo activo debe ser un valor booleano' })
  @IsOptional()
  activo?: boolean;

  @ApiPropertyOptional({
    description: 'UUID de la sucursal a la que pertenece el usuario.',
    example: '550e8400-e29b-41d4-a716-446655440004',
    format: 'uuid',
  })
  @IsGuid({ message: 'El campo sucursalId debe ser un UUID válido' })
  @IsOptional()
  sucursalId?: string;
}

export function capitalizeFirstLetter(value: string): string {
  if (typeof value !== 'string') return value;
  value = value.trim().toLowerCase();
  return value.charAt(0).toUpperCase() + value.slice(1);
}
