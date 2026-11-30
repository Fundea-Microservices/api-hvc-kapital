import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationActiveDto } from 'src/common/dto/pagination-active.dto';

export class PaginationFuncionalidadDto extends PaginationActiveDto {
  @ApiPropertyOptional({
    description: 'Filtra las funcionalidades por módulo.',
    example: 'a1b2c3d4-e5f6-4789-9012-3456789abcde',
  })
  @IsOptional()
  @IsUUID(undefined, { message: 'Campo moduloId debe ser un UUID válido.' })
  moduloId?: string;
}