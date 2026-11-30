import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from 'src/common';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

export class PaginationCatalogoDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filtra por módulo (vía funcionalidad).' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo moduloId debe ser un UUID válido.' })
  moduloId?: string;

  @ApiPropertyOptional({ description: 'Filtra por funcionalidad.' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo funcionalidadId debe ser un UUID válido.' })
  funcionalidadId?: string;

  @ApiPropertyOptional({
    description: 'Filtra por catálogo padre exacto.',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo catalogoPadreId debe ser un UUID válido.' })
  catalogoPadreId?: string;

  @ApiPropertyOptional({
    description: 'Si es true, devuelve únicamente catálogos raíz.',
    example: false,
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo raiz debe ser un valor booleano.' })
  @Transform(toBoolean)
  raiz?: boolean;

  @ApiPropertyOptional({ description: 'Filtra por estado operativo.' })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;
}