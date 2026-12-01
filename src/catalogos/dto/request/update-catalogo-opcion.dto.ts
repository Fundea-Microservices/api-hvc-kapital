// PartialType se toma de @nestjs/swagger para conservar los metadatos de
// @ApiProperty en /v1/docs.
import { PartialType } from '@nestjs/swagger';
import { CreateCatalogoOpcionDto } from './create-catalogo-opcion.dto';

export class UpdateCatalogoOpcionDto extends PartialType(
  CreateCatalogoOpcionDto,
) {}