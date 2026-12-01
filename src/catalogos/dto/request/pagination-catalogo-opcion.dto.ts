import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationDto } from 'src/common';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

export class PaginationCatalogoOpcionDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filtra por opción padre exacta.' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo opcionPadreId debe ser un UUID válido.' })
  opcionPadreId?: string;

  @ApiPropertyOptional({ description: 'Filtra por estado operativo.' })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({
    description:
      'En modo edición: además de las opciones activas, incluye esta opción aunque esté inactiva (para conservar el vínculo actual).',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo incluirOpcionId debe ser un UUID válido.' })
  incluirOpcionId?: string;
}