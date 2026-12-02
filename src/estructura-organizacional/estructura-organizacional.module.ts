import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PuestosOrganizacionalesController } from './puestos-organizacionales.controller';
import { PuestosOrganizacionalesService } from './puestos-organizacionales.service';

/**
 * Estructura y Puestos Organizacionales.
 *
 * AuthModule aporta los repositorios (EntitiesProvider) y la misma instancia de
 * AuthorizationExecutorService, de modo que las escrituras pasan por el punto
 * de control de autorización como el resto del sistema.
 */
@Module({
  imports: [AuthModule],
  controllers: [PuestosOrganizacionalesController],
  providers: [PuestosOrganizacionalesService],
})
export class EstructuraOrganizacionalModule {}
