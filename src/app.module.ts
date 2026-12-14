import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { StorageModule } from './storage/storage.module';
import { CarouselModule } from './carousel/carousel.module';
import { DispositivosModule } from './dispositivos/dispositivos.module';
import { SesionesAppModule } from './sesiones-app/sesiones-app.module';
import { CatalogosModule } from './catalogos/catalogos.module';
import { ConfigGeneralModule } from './config-general/config-general.module';
import { EstructuraOrganizacionalModule } from './estructura-organizacional/estructura-organizacional.module';
import { UiConfigModule } from './ui-config/ui-config.module';
import { AuthGuard } from './common/guards/auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 30 },
      { name: 'medium', ttl: 60000, limit: 100 },
      { name: 'long', ttl: 3600000, limit: 500 },
    ]),
    AuthModule,
    StorageModule,
    CarouselModule,
    DispositivosModule,
    SesionesAppModule,
    CatalogosModule,
    ConfigGeneralModule,
    EstructuraOrganizacionalModule,
    UiConfigModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      // Se registra después del AuthGuard para que request.user ya esté disponible.
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
