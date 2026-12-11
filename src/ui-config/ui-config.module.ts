import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import {
  UiAccionAdminController,
  UiBitacoraAdminController,
  UiBotonAdminController,
  UiCuerpoAdminController,
  UiFiltroAdminController,
  UiIconoAdminController,
  UiPantallaAdminController,
  UiTablaColumnaAdminController,
} from './controllers/ui-admin.controller';
import { UiRuntimeController } from './controllers/ui-runtime.controller';
import { UiAdminService } from './services/ui-admin.service';
import { UiBitacoraService } from './services/ui-bitacora.service';
import { UiRuntimeService } from './services/ui-runtime.service';

@Module({
  imports: [AuthModule],
  controllers: [
    UiRuntimeController,
    UiPantallaAdminController,
    UiAccionAdminController,
    UiBotonAdminController,
    UiFiltroAdminController,
    UiCuerpoAdminController,
    UiTablaColumnaAdminController,
    UiIconoAdminController,
    UiBitacoraAdminController,
  ],
  providers: [UiBitacoraService, UiAdminService, UiRuntimeService],
  exports: [UiBitacoraService, UiAdminService, UiRuntimeService],
})
export class UiConfigModule {}
