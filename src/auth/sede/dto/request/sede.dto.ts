import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsGuid } from 'src/common/validators/is-guid.decorator';

export class CreateSedeDto {
  @ApiProperty({ description: 'Nombre de la sede', example: 'Sede Central' })
  @IsString({ message: 'El nombre debe ser una cadena de texto' })
  @MinLength(3, { message: 'El nombre debe tener al menos 3 caracteres' })
  @MaxLength(150, { message: 'El nombre no puede exceder 150 caracteres' })
  nombre!: string;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo PAIS.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsGuid({ message: 'El campo paisId debe ser un UUID válido' })
  paisId?: string | null;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo DEPARTAMENTO (hijo de paisId).',
  })
  @IsOptional()
  @IsGuid({ message: 'El campo departamentoId debe ser un UUID válido' })
  departamentoId?: string | null;

  @ApiPropertyOptional({
    description: 'UUID de la opción del catálogo MUNICIPIO (hijo de departamentoId).',
  })
  @IsOptional()
  @IsGuid({ message: 'El campo municipioId debe ser un UUID válido' })
  municipioId?: string | null;

  @ApiPropertyOptional({
    description: 'Departamento en texto legado (compatibilidad).',
    example: 'GUATEMALA',
  })
  @IsOptional()
  @IsString({ message: 'El departamento debe ser una cadena de texto' })
  @MaxLength(100, { message: 'El departamento no puede exceder 100 caracteres' })
  departamento?: string;

  @ApiPropertyOptional({
    description: 'Municipio en texto legado (compatibilidad).',
    example: 'GUATEMALA',
  })
  @IsOptional()
  @IsString({ message: 'El municipio debe ser una cadena de texto' })
  @MaxLength(100, { message: 'El municipio no puede exceder 100 caracteres' })
  municipio?: string;

  @ApiPropertyOptional({ description: 'Número de teléfono de la sede', example: '2345-6789' })
  @IsOptional()
  @IsString({ message: 'El teléfono debe ser una cadena de texto' })
  @MaxLength(20, { message: 'El teléfono no puede exceder 20 caracteres' })
  telefono?: string;

  @ApiPropertyOptional({ description: 'Dirección física de la sede', example: '5a Avenida 10-20, Zona 1' })
  @IsOptional()
  @IsString({ message: 'La dirección debe ser una cadena de texto' })
  @MaxLength(255, { message: 'La dirección no puede exceder 255 caracteres' })
  direccion?: string;

  @ApiPropertyOptional({
    description: 'Correo electrónico de contacto de la sede.',
    example: 'sede.central@hvckapital.com',
  })
  @IsOptional()
  @IsEmail({}, { message: 'correoElectronico debe ser un correo válido' })
  @MaxLength(150, { message: 'El correo electrónico no puede exceder 150 caracteres' })
  correoElectronico?: string | null;

  @ApiPropertyOptional({
    description:
      'Operador autorizado. Obligatorio cuando el país no es Guatemala (código GT); con Guatemala se guarda null.',
  })
  @ValidateIf((dto: CreateSedeDto) => !!dto.paisId && !!dto.operadorAutorizado)
  @IsString({ message: 'El operador autorizado debe ser una cadena de texto' })
  @MaxLength(150, { message: 'El operador autorizado no puede exceder 150 caracteres' })
  operadorAutorizado?: string | null;

  @ApiPropertyOptional({ description: 'Indica si la sede es la casa central.', default: false })
  @IsOptional()
  @IsBoolean({ message: 'El campo central debe ser un valor booleano' })
  central?: boolean;
}

export class UpdateSedeDto extends PartialType(CreateSedeDto) {
  @ApiPropertyOptional({
    description: 'UUID de la sede',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsGuid({ message: 'El id debe ser un UUID válido' })
  @IsOptional()
  id?: string;
}
