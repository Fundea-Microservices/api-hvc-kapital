import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { UiBitacoraConfig } from 'database/entities/ui/ui-bitacora-config.entity';
import { UiVersionConfig } from 'database/entities/ui/ui-version-config.entity';
import { BaseService } from 'src/common';
import { PaginationUiConfigDto } from '../dto';

export interface RegistroBitacoraUi {
  entidad: string;
  registroId: string;
  accion: 'INSERT' | 'UPDATE' | 'SOFT_DELETE';
  versionAnterior?: unknown;
  versionNueva?: unknown;
  usuarioId?: string | null;
}

/**
 * Auditoría inmutable y versionado global de la configuración UI.
 *
 * Cada escritura administrativa registra su evento y bumpa la versión en la
 * MISMA transacción, para que el `ETag` del runtime nunca quede desfasado
 * respecto de la bitácora.
 */
@Injectable()
export class UiBitacoraService extends BaseService {
  protected readonly logger = new Logger(UiBitacoraService.name);

  constructor(
    @Inject('UI_BITACORA_CONFIG_REPOSITORY')
    private readonly bitacoraRepository: Repository<UiBitacoraConfig>,

    @Inject('UI_VERSION_CONFIG_REPOSITORY')
    private readonly versionRepository: Repository<UiVersionConfig>,
  ) {
    super();
  }

  /** Estado actual del versionado (para GET /ui/version). */
  async versionActual(): Promise<{ version: number; updated_at: Date | null }> {
    const registro = await this.versionRepository.findOne({ where: { id: 1 } });
    return {
      version: registro?.version ?? 1,
      updated_at: registro?.updated_at ?? null,
    };
  }

  /** Respuesta HTTP del singleton de versión. */
  async findVersion() {
    const { version, updated_at } = await this.versionActual();

    return this.customSuccessResponse(
      { version, updated_at },
      null,
      HttpStatus.OK,
      'Versión de configuración UI consultada correctamente',
      'ui/version',
    );
  }

  /** Listado paginado de la bitácora (solo lectura). */
  async findAll(paginationDto: PaginationUiConfigDto) {
    try {
      const {
        page = 1,
        limit = 10,
        busqueda = '',
        todos,
        entidad,
        registroId,
      } = paginationDto;

      const qb = this.bitacoraRepository
        .createQueryBuilder('b')
        .leftJoinAndSelect('b.usuario', 'usuario');

      if (busqueda) {
        qb.andWhere(
          new Brackets((sub) => {
            sub
              .where('b.registroId LIKE :busqueda')
              .orWhere('b.entidad LIKE :busqueda')
              .orWhere('b.accion LIKE :busqueda');
          }),
          { busqueda: `%${busqueda}%` },
        );
      }

      if (entidad) {
        qb.andWhere('b.entidad = :entidad', { entidad });
      }

      if (registroId) {
        qb.andWhere('b.registroId = :registroId', { registroId });
      }

      qb.orderBy('b.created_at', 'DESC');

      if (!todos) {
        qb.skip((page - 1) * limit).take(limit);
      }

      const [data, total] = await qb.getManyAndCount();

      const metadata = todos
        ? { total, page: 1, limit: total }
        : { total, page, limit };

      return this.customSuccessResponse(
        data,
        metadata,
        HttpStatus.OK,
        'Bitácora de configuración UI listada correctamente',
        'ui/admin/bitacora',
      );
    } catch (error) {
      this.customThrowError(
        error,
        'UI-BIT-01',
        'Error listando la bitácora de configuración UI',
      );
    }
  }

  /**
   * Registra el evento de auditoría y bumpa la versión global.
   * Debe invocarse con el `EntityManager` de la transacción de la escritura.
   */
  async registrarCambio(
    manager: EntityManager,
    evento: RegistroBitacoraUi,
  ): Promise<number> {
    const bitacoraRepo = manager.getRepository(UiBitacoraConfig);

    await bitacoraRepo.save(
      bitacoraRepo.create({
        entidad: evento.entidad,
        registroId: String(evento.registroId),
        accion: evento.accion,
        versionAnterior:
          evento.versionAnterior === undefined
            ? null
            : JSON.stringify(evento.versionAnterior),
        versionNueva:
          evento.versionNueva === undefined
            ? null
            : JSON.stringify(evento.versionNueva),
        usuarioId: evento.usuarioId ?? null,
      }),
    );

    return this.incrementarVersion(manager);
  }

  /** Incremento atómico del singleton. Devuelve la versión resultante. */
  async incrementarVersion(manager: EntityManager): Promise<number> {
    await manager.query(`
      IF NOT EXISTS (SELECT 1 FROM [ui].[UiVersionConfig] WHERE [id] = 1)
        INSERT INTO [ui].[UiVersionConfig] ([id], [version], [updated_at])
        VALUES (1, 1, getdate());

      UPDATE [ui].[UiVersionConfig]
        SET [version] = [version] + 1, [updated_at] = getdate()
        WHERE [id] = 1;
    `);

    const registro = await manager
      .getRepository(UiVersionConfig)
      .findOne({ where: { id: 1 } });

    return registro?.version ?? 1;
  }
}
