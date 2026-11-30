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
import {
  CATALOGO_CODIGO_REGEX,
  toCodigoCatalogo,
} from '../../utils/catalogo.util';

export class CreateCatalogoOpcionDto {
  @ApiPropertyOptional({
    description:
      'UUID de la opción padre. Obligatorio cuando el catálogo es hijo (tiene `catalogoPadreId`); debe pertenecer al catálogo padre y estar activa al crear. En un catálogo raíz debe omitirse.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo opcionPadreId debe ser un UUID válido.' })
  opcionPadreId?: string | null;

  @ApiProperty({
    description:
      'Código único dentro del catálogo. Se guarda en mayúsculas; máximo 30 caracteres.',
    example: 'AGE-001',
    maxLength: 30,
  })
  @Transform(toCodigoCatalogo)
  @IsString({ message: 'Campo codigo debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(30, { message: 'Campo codigo no puede exceder 30 caracteres.' })
  @Matches(CATALOGO_CODIGO_REGEX, {
    message:
      'Campo codigo solo admite letras, números, punto (.), guion (-) y guion bajo (_), sin espacios.',
  })
  codigo!: string;

  @ApiProperty({
    description: 'Nombre visible de la opción.',
    example: 'Casa Central Zona Pradera',
    maxLength: 100,
  })
  @IsString({ message: 'Campo nombre debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo nombre es obligatorio.' })
  @MaxLength(100, { message: 'Campo nombre no puede exceder 100 caracteres.' })
  nombre!: string;

  @ApiPropertyOptional({
    description: 'Posición de despliegue ascendente (>= 1).',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Campo orden debe ser un número entero.' })
  @Min(1, { message: 'Campo orden debe ser mayor o igual a 1.' })
  orden?: number;

  @ApiPropertyOptional({
    description:
      'Marca la opción como predeterminada de su rama `(catalogoId, opcionPadreId)`. Desmarca a las hermanas en la misma transacción.',
    example: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo porDefecto debe ser un valor booleano.' })
  @Transform(toBoolean)
  porDefecto?: boolean;

  @ApiPropertyOptional({ description: 'Estado operativo.', default: true })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;
}