import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { CatalogosController } from './catalogos.controller';
import { CatalogosService } from './catalogos.service';
import { CatalogoOpcionesController } from './opciones/catalogo-opciones.controller';
import { CatalogoOpcionesService } from './opciones/catalogo-opciones.service';

/**
 * Catálogos Maestros Jerárquicos (`config.Catalogo` / `config.CatalogoOpciones`).
 *
 * AuthModule aporta los repositorios (EntitiesProvider) y la misma instancia de
 * AuthorizationExecutorService, de modo que las escrituras pasan por el punto
 * de control de autorización como el resto del sistema.
 */
@Module({
  imports: [AuthModule],
  controllers: [CatalogosController, CatalogoOpcionesController],
  providers: [CatalogosService, CatalogoOpcionesService],
})
export class CatalogosModule {}