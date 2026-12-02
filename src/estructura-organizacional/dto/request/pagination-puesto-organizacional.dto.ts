import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from 'src/common';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

export class PaginationPuestoOrganizacionalDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filtra por opción de AREA_UNIDAD.' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo areaId debe ser un UUID válido.' })
  areaId?: string;

  @ApiPropertyOptional({
    description: 'Filtra por opción de NIVEL_JERARQUICO.',
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo nivelJerarquicoId debe ser un UUID válido.',
  })
  nivelJerarquicoId?: string;

  @ApiPropertyOptional({ description: 'Filtra por opción de TIPO_LINEA.' })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo tipoLineaId debe ser un UUID válido.',
  })
  tipoLineaId?: string;

  @ApiPropertyOptional({ description: 'Filtra por estado operativo.' })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({
    description:
      'Si es true, incluye los puestos inactivos. Por defecto solo se listan los activos.',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo incluirInactivos debe ser un valor booleano.' })
  @Transform(toBoolean)
  incluirInactivos?: boolean;
}
