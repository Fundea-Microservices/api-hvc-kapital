import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { toBoolean } from 'src/common/transformers/boolean.transformer';
import {
  CATALOGO_CODIGO_REGEX,
  toCodigoCatalogo,
} from '../../utils/catalogo.util';

export class CreateCatalogoDto {
  @ApiProperty({
    description: 'UUID de la funcionalidad a la que pertenece el catálogo.',
  })
  @IsUUID(undefined, { message: 'Campo funcionalidadId debe ser un UUID válido.' })
  @IsNotEmpty({ message: 'Campo funcionalidadId es obligatorio.' })
  funcionalidadId!: string;

  @ApiPropertyOptional({
    description:
      'UUID del catálogo padre. `null`/omitido crea un catálogo raíz; con valor crea un catálogo hijo cuyas opciones deberán apuntar a opciones del padre.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo catalogoPadreId debe ser un UUID válido.' })
  catalogoPadreId?: string | null;

  @ApiProperty({
    description:
      'Código único global del catálogo. Se guarda en mayúsculas; máximo 30 caracteres.',
    example: 'CASA_CENTRAL',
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
    description: 'Nombre visible del catálogo.',
    example: 'Casa Central',
    maxLength: 100,
  })
  @IsString({ message: 'Campo nombre debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo nombre es obligatorio.' })
  @MaxLength(100, { message: 'Campo nombre no puede exceder 100 caracteres.' })
  nombre!: string;

  @ApiPropertyOptional({
    description: 'Detalle funcional del catálogo.',
    maxLength: 255,
    nullable: true,
  })
  @IsOptional()
  @IsString({ message: 'Campo descripcion debe ser una cadena de texto.' })
  @MaxLength(255, {
    message: 'Campo descripcion no puede exceder 255 caracteres.',
  })
  descripcion?: string | null;

  @ApiPropertyOptional({ description: 'Estado operativo.', default: true })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;
}