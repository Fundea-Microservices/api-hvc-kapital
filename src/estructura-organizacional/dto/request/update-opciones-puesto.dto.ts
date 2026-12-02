import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { toBoolean } from 'src/common/transformers/boolean.transformer';

/**
 * Actualización acotada de opciones operativas: estado y suplente.
 * Los datos estructurales (área, nivel, tipo de línea y superior) se cambian
 * mediante PATCH /:id.
 */
export class UpdateOpcionesPuestoDto {
  @ApiPropertyOptional({
    description:
      'Estado operativo. No se puede inactivar un puesto con subordinados activos.',
  })
  @IsOptional()
  @IsBoolean({ message: 'Campo activo debe ser un valor booleano.' })
  @Transform(toBoolean)
  activo?: boolean;

  @ApiPropertyOptional({
    description: 'UUID del puesto suplente; `null` elimina la suplencia.',
    nullable: true,
  })
  @IsOptional()
  @IsUUID(undefined, {
    message: 'Campo puestoSuplenteId debe ser un UUID válido.',
  })
  puestoSuplenteId?: string | null;
}
