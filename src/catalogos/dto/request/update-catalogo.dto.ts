// PartialType se toma de @nestjs/swagger para conservar los metadatos de
// @ApiProperty en /v1/docs.
import { PartialType } from '@nestjs/swagger';
import { CreateCatalogoDto } from './create-catalogo.dto';

export class UpdateCatalogoDto extends PartialType(CreateCatalogoDto) {}