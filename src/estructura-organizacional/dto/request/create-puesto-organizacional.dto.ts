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
  PUESTO_CODIGO_REGEX,
  toCodigoPuesto,
} from '../../utils/estructura.util';

export class CreatePuestoOrganizacionalDto {
  @ApiProperty({
    description:
      'Código único entre los puestos vivos. Se guarda en mayúsculas; admite letras, números y guiones (máx. 20).',
    example: 'PST-GOB-01',
    maxLength: 20,
  })
  @Transform(toCodigoPuesto)
  @IsString({ message: 'Campo codigo debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo codigo es obligatorio.' })
  @MaxLength(20, { message: 'Campo codigo no puede exceder 20 caracteres.' })
  @Matches(PUESTO_CODIGO_REGEX, {
    message:
      'Campo codigo solo admite letras, números y guiones, sin espacios.',
  })
  codigo!: string;

  @ApiProperty({
    description: 'Nombre del puesto organizacional.',
    example: 'Gerente General',
    maxLength: 150,
  })
  @IsString({ message: 'Campo nombre debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Campo nombre es obligatorio.' })
  @MaxLength(150, { message: 'Campo nombre no puede exceder 150 caracteres.' })
  nombre!: string;

  @ApiProperty({
    description: 'UUID de la opción del catálogo AREA_UNIDAD.',
  })
  @IsUUID(undefined, { message: 'Campo areaId debe ser un UUID válido.' })
  @IsNotEmpty({ message: 'Campo areaId es obligatorio.' })
  areaId!: string;

  @ApiProperty({
    description: 'UUID de la opción del catálogo NIVEL_JERARQUICO.',
  })
  @IsUUID(undefined, {
    message: 'Campo nivelJerarquicoId debe ser un UUID válido.',
  })
  @IsNotEmpty({ message: 'Campo nivelJerarquicoId es obligatorio.' })
  nivelJerarquicoId!: string;

  @ApiProperty({
    description: 'UUID de la opción del catálogo TIPO_LINEA.',
  })
  @IsUUID(undefined, { message: 'Campo tipoLineaId debe ser un UUID válido.' })
  @IsNotEmpty({ message: 'Campo tipoLineaId es obligatorio.' })
  tipoLineaId!: string;

  @ApiPropertyOptional({
    description:
      'UUID del puesto superior. Obligatorio salvo en el nivel raíz DIRECTIVO.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo puestoSuperiorId debe ser un UUID válido.',
  })
  puestoSuperiorId?: string | null;

  @ApiPropertyOptional({
    description: 'UUID del puesto que cubre temporalmente al titular.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo puestoSuplenteId debe ser un UUID válido.',
  })
  puestoSuplenteId?: string | null;

  @ApiPropertyOptional({ description: 'Estado operativo.', default: true })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;
}
