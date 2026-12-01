// PartialType se toma de @nestjs/swagger para conservar los metadatos de
// @ApiProperty en /v1/docs.
import { PartialType } from '@nestjs/swagger';
import { CreateFuncionalidadDto } from './create-funcionalidad.dto';

export class UpdateFuncionalidadDto extends PartialType(CreateFuncionalidadDto) {}