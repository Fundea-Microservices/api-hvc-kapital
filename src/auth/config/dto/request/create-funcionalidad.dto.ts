import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { toBoolean } from 'src/common/transformers/boolean.transformer';
import { toCodigoConfig } from './create-config-modulo.dto';

/** El código es la clave natural de negocio: mayúsculas, dígitos y guion bajo. */
export const FUNCIONALIDAD_CODIGO_REGEX = /^[A-Z0-9_]+$/;

export class CreateFuncionalidadDto {
  @ApiProperty({
    description: 'UUID del módulo al que pertenece la funcionalidad.',
    example: 'a1b2c3d4-e5f6-4789-9012-3456789abcde',
  })
  @IsUUID(undefined, { message: 'Campo moduloId debe ser un UUID válido.' })
  @IsNotEmpty({ message: 'Campo moduloId es obligatorio.' })
  moduloId!: string;

  @ApiProperty({
    description: 'Código único e inmutable de la funcionalidad (clave de negocio).',
    example: 'FUNC_CONFIG_GENERAL',
    maxLength: 60,
  })
  @Transform(toCodigoConfig)
  @IsString({ message: 'Campo codigo debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(60, { message: 'Campo codigo no puede exceder 60 caracteres.' })
  @Matches(FUNCIONALIDAD_CODIGO_REGEX, {
    message: 'Campo codigo solo admite mayúsculas, dígitos y guion bajo.',
  })
  codigo!: string;

  @ApiProperty({
    description: 'Nombre visible de la funcionalidad.',
    example: 'Configuración General',
    maxLength: 120,
  })
  @IsString({ message: 'Campo nombre debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo nombre es obligatorio.' })
  @MaxLength(120, { message: 'Campo nombre no puede exceder 120 caracteres.' })
  nombre!: string;

  @ApiPropertyOptional({
    description: 'Descripción funcional.',
    example: 'Catálogos maestros de la configuración institucional.',
    maxLength: 255,
  })
  @IsOptional()
  @IsString({ message: 'Campo descripcion debe ser una cadena de texto.' })
  @MaxLength(255, {
    message: 'Campo descripcion no puede exceder 255 caracteres.',
  })
  descripcion?: string;

  @ApiPropertyOptional({
    description:
      'Orden de despliegue dentro de su módulo. Si se omite, se asigna al final.',
    example: 1,
    minimum: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Campo orden debe ser un número entero.' })
  @Min(0, { message: 'Campo orden no puede ser negativo.' })
  orden?: number;

  @ApiPropertyOptional({
    description: 'Indica si la funcionalidad está vigente.',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;
}