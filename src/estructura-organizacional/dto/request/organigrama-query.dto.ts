import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

export class OrganigramaQueryDto {
  @ApiPropertyOptional({
    description:
      'Si es true, incluye los puestos inactivos. Por defecto solo se dibujan los activos.',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo incluirInactivos debe ser un valor booleano.' })
  @Transform(toBoolean)
  incluirInactivos?: boolean;

  @ApiPropertyOptional({
    description:
      'Texto de búsqueda sobre código, nombre, área, nivel o tipo de línea. Devuelve las coincidencias con sus ancestros.',
    example: 'Gerente',
  })
  @IsOptional()
  @IsString({ message: 'Campo busqueda debe ser una cadena de texto.' })
  busqueda?: string;
}
