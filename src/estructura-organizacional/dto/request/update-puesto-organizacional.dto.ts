import { PartialType } from '@nestjs/swagger';
import { CreatePuestoOrganizacionalDto } from './create-puesto-organizacional.dto';

export class UpdatePuestoOrganizacionalDto extends PartialType(
  CreatePuestoOrganizacionalDto,
) {}
