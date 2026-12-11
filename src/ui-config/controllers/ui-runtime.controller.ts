import { Controller, Get, Headers, Param, Res } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { GetUser } from 'src/common/decorators/get-user.decorator';
import { ParseGuidPipe } from 'src/common/pipes/parse-guid.pipe';
import { Usuario } from 'database/entities/usuario.entity';
import { UiBitacoraService } from '../services/ui-bitacora.service';
import { UiRuntimeService } from '../services/ui-runtime.service';

@ApiTags('UI Runtime')
@ApiBearerAuth('jwt')
@Controller('ui')
export class UiRuntimeController {
  constructor(
    private readonly runtimeService: UiRuntimeService,
    private readonly bitacoraService: UiBitacoraService,
  ) {}

  @Get('version')
  @ApiOperation({
    summary: 'Consultar la versión global de la configuración UI',
    description:
      'Devuelve `{ version, updated_at }`. Responde 304 si el `If-None-Match` coincide con el ETag actual (`"ui-<version>"`).',
  })
  @ApiOkResponse({ description: 'Versión actual de la configuración UI.' })
  async version(
    @Res({ passthrough: true }) res: Response,
    @Headers('if-none-match') ifNoneMatch?: string,
  ) {
    const respuesta = await this.bitacoraService.findVersion();
    const version = this.versionDe(respuesta.data);

    if (this.aplicarEtag(res, version, ifNoneMatch)) {
      return null;
    }

    return respuesta;
  }

  @Get('pantallas/por-codigo/:codigo')
  @ApiOperation({
    summary: 'Resolver una pantalla por código',
    description:
      'Devuelve la pantalla, su menú y breadcrumb, acciones, botones, filtros y cuerpos con columnas. Los elementos cuyo permiso no tenga concedido el usuario se excluyen del payload.',
  })
  async porCodigo(
    @Param('codigo') codigo: string,
    @GetUser() usuario: Usuario,
    @Res({ passthrough: true }) res: Response,
    @Headers('if-none-match') ifNoneMatch?: string,
  ) {
    const respuesta = await this.runtimeService.porCodigo(codigo, usuario);

    if (this.aplicarEtag(res, this.versionDe(respuesta.data), ifNoneMatch)) {
      return null;
    }

    return respuesta;
  }

  @Get('pantallas/por-menu/:menuId')
  @ApiOperation({
    summary: 'Resolver la pantalla asociada a un menú/submenú',
    description:
      'Relación 1:1 entre menú y pantalla. Devuelve el mismo payload que la resolución por código.',
  })
  async porMenu(
    @Param('menuId', ParseGuidPipe) menuId: string,
    @GetUser() usuario: Usuario,
    @Res({ passthrough: true }) res: Response,
    @Headers('if-none-match') ifNoneMatch?: string,
  ) {
    const respuesta = await this.runtimeService.porMenu(menuId, usuario);

    if (this.aplicarEtag(res, this.versionDe(respuesta.data), ifNoneMatch)) {
      return null;
    }

    return respuesta;
  }

  /** Extrae la versión del payload resuelto (contrato interno del módulo). */
  private versionDe(data: unknown): number {
    const version = (data as { version?: number } | null)?.version;
    return typeof version === 'number' ? version : 1;
  }

  /** Aplica el ETag estable de la configuración y resuelve el 304. */
  private aplicarEtag(
    res: Response,
    version: number,
    ifNoneMatch?: string,
  ): boolean {
    const etag = `"ui-${version}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'private, no-cache');

    if (ifNoneMatch && ifNoneMatch.trim() === etag) {
      res.status(304);
      return true;
    }

    return false;
  }
}
