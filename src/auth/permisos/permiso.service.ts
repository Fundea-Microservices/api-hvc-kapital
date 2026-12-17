import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { EntityManager, Like, Repository } from 'typeorm';
import { Permiso } from 'database/entities/permisos/permiso.entity';
import { UiVersionConfig } from 'database/entities/ui/ui-version-config.entity';
import { PermisoRol } from 'database/entities/permisos/permiso-rol.entity';
import { PermisoUsuario } from 'database/entities/permisos/permiso-usuario.entity';
import { Usuario } from 'database/entities/usuario.entity';
import { BaseService } from 'src/common';
import { PaginationDto } from 'src/common/dto/pagination.dto';
import { CreatePermisoDto, UpdatePermisoDto } from './dto';
import { AuthorizationExecutorService } from '../usuarios/authorization-executor.service';

@Injectable()
export class PermisoService extends BaseService {
  constructor(
    @Inject('PERMISO_REPOSITORY')
    private readonly permisoRepository: Repository<Permiso>,
    @Inject('PERMISO_ROL_REPOSITORY')
    private readonly permisoRolRepository: Repository<PermisoRol>,
    @Inject('PERMISO_USUARIO_REPOSITORY')
    private readonly permisoUsuarioRepository: Repository<PermisoUsuario>,
    @Inject('USUARIO_REPOSITORY')
    private readonly usuarioRepository: Repository<Usuario>,

    private readonly executor: AuthorizationExecutorService,
  ) {
    super();
  }

  protected readonly logger = new Logger('PermisoService');

  /**
   * Permisos efectivos del usuario del token.
   * Misma regla que PermissionsGuard: admin lo puede todo; si no, los del rol
   * más las excepciones que permiten y menos las que niegan.
   */
  // AUT-95
  async misPermisos(usuario: Usuario) {
    try {
      const esAdmin = usuario?.rol?.esAdmin === true;

      // Solo los activos: un permiso desactivado no se puede ejercer.
      const activos = await this.permisoRepository.find({
        where: { activo: true },
        select: { id: true, codigo: true },
      });

      let codigos: string[];

      if (esAdmin) {
        codigos = activos.map((permiso) => permiso.codigo);
      } else {
        const porId = new Map(activos.map((p) => [p.id, p.codigo]));

        const delRol = usuario?.rol?.id
          ? await this.permisoRolRepository.find({
              where: { rolId: usuario.rol.id },
              select: { permisoId: true },
            })
          : [];

        const excepciones = await this.permisoUsuarioRepository.find({
          where: { usuarioId: usuario.id },
          select: { permisoId: true, permitido: true },
        });

        const efectivos = new Set(
          delRol.map((fila) => fila.permisoId).filter((id) => porId.has(id)),
        );

        for (const excepcion of excepciones) {
          if (!porId.has(excepcion.permisoId)) continue;
          if (excepcion.permitido) efectivos.add(excepcion.permisoId);
          else efectivos.delete(excepcion.permisoId);
        }

        codigos = [...efectivos].map((id) => porId.get(id) as string);
      }

      codigos.sort((a, b) => a.localeCompare(b));

      return this.customSuccessResponse(
        {
          usuarioId: usuario.id,
          rol: usuario?.rol?.nombre ?? null,
          esAdmin,
          permisos: codigos,
        },
        { total: codigos.length },
        HttpStatus.OK,
        'Permisos obtenidos correctamente',
        'auth/permisos/mis-permisos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-95', 'Error obteniendo los permisos');
    }
  }

  // AUT-90
  async create(createDto: CreatePermisoDto) {
    try {
      createDto.codigo = createDto.codigo.toUpperCase();
      createDto.accion = createDto.accion.toUpperCase();

      const existente = await this.permisoRepository.findOneBy({
        codigo: createDto.codigo,
      });
      if (existente) {
        return this.customThrowError(
          null,
          'AUT-90-01',
          `Ya existe un permiso con el código ${createDto.codigo}`,
        );
      }

      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      const permiso = this.permisoRepository.create(createDto);
      const saved = await this.permisoRepository.save(permiso);
      await this.incrementarVersionUi(this.permisoRepository.manager);
      return this.customSuccessResponse(
        saved,
        null,
        HttpStatus.CREATED,
        'Permiso creado exitosamente',
        'auth/permisos',
      );
    } catch (error) {
      // El 428 del punto de autorización debe llegar intacto al filtro
      // global (patrón de usuarios.service.ts): no se reenvuelve.
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-90', 'Error al crear permiso');
    }
  }

  // AUT-91
  async findAll(paginationDto: PaginationDto) {
    try {
      const { page, limit, busqueda, todos } = paginationDto;

      if (todos) {
        const [data, total] = await this.permisoRepository.findAndCount({
          order: { modulo: 'ASC', accion: 'ASC' },
        });
        return this.customSuccessResponse(
          data,
          { total, page: 1, limit: total },
          HttpStatus.OK,
          'Permisos listados correctamente',
          'auth/permisos',
        );
      }

      const [data, total] = await this.permisoRepository.findAndCount({
        where: busqueda ? { codigo: Like(`%${busqueda}%`) } : {},
        skip: (page - 1) * limit,
        take: limit,
        order: { modulo: 'ASC', accion: 'ASC' },
      });

      return this.customSuccessResponse(
        data,
        { total, page, limit },
        HttpStatus.OK,
        'Permisos listados correctamente',
        'auth/permisos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-91', 'Error al listar permisos');
    }
  }

  // AUT-92
  async findOne(id: string) {
    try {
      const permiso = await this.permisoRepository.findOneBy({ id });
      if (!permiso) {
        return this.customThrowError(
          null,
          'AUT-92-01',
          `Permiso con ID ${id} no encontrado`,
        );
      }
      return this.customSuccessResponse(
        permiso,
        null,
        HttpStatus.OK,
        'Permiso encontrado',
        'auth/permisos',
      );
    } catch (error) {
      this.customThrowError(error, 'AUT-92', 'Error al buscar permiso');
    }
  }

  // AUT-93
  async update(id: string, updateDto: UpdatePermisoDto) {
    try {
      const permiso = await this.permisoRepository.findOneBy({ id });
      if (!permiso) {
        return this.customThrowError(
          null,
          'AUT-93-01',
          `Permiso con ID ${id} no encontrado`,
        );
      }

      if (updateDto.accion) {
        updateDto.accion = updateDto.accion.toUpperCase();
      }

      if (updateDto.codigo) {
        updateDto.codigo = updateDto.codigo.toUpperCase();
        const existente = await this.permisoRepository.findOneBy({
          codigo: updateDto.codigo,
        });
        if (existente && existente.id !== id) {
          return this.customThrowError(
            null,
            'AUT-93-02',
            `Ya existe un permiso con el código ${updateDto.codigo}`,
          );
        }
      }

      // permisoId no es actualizable
      delete updateDto.permisoId;

      // PUNTO DE CONTROL: validaciones y búsquedas completadas,
      // justo antes de la primera escritura en la base de datos.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.permisoRepository.update(id, updateDto);
      const updated = await this.permisoRepository.findOneBy({ id });
      await this.incrementarVersionUi(this.permisoRepository.manager);
      return this.customSuccessResponse(
        updated,
        null,
        HttpStatus.OK,
        'Permiso actualizado correctamente',
        'auth/permisos',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-93', 'Error al actualizar permiso');
    }
  }

  // AUT-94
  async remove(id: string) {
    try {
      const permiso = await this.permisoRepository.findOneBy({ id });
      if (!permiso) {
        return this.customThrowError(
          null,
          'AUT-94-01',
          `Permiso con ID ${id} no encontrado`,
        );
      }
      // PUNTO DE CONTROL: validaciones completadas, justo antes de escribir.
      await this.executor.verificarPuntoDeAutorizacion();

      await this.permisoRepository.delete(id);
      await this.incrementarVersionUi(this.permisoRepository.manager);
      return this.customSuccessResponse(
        null,
        null,
        HttpStatus.OK,
        'Permiso eliminado exitosamente',
        'auth/permisos',
      );
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.customThrowError(error, 'AUT-94', 'Error al eliminar permiso');
    }
  }

  // AUT-105
  /**
   * Verifica si un usuario tiene autorización para un permiso específico.
   * Primero verifica la tabla Permiso_Rol (por el rol del usuario);
   * si no tiene autorización ahí, verifica la tabla Permiso_Usuario (asignación directa).
   *
   * @param usuarioId UUID del usuario a verificar
   * @param permisoId UUID del permiso a verificar
   * @returns Objeto con tieneAutorizacion (boolean) y fuente ('rol' | 'usuario' | null)
   */
  async verificarAutorizacion(usuarioId: string, permisoId: string) {
    try {
      // 1. Obtener el usuario para conocer su rolId
      const usuario = await this.usuarioRepository.findOneBy({ id: usuarioId });
      if (!usuario) {
        return this.customThrowError(
          null,
          'AUT-105-01',
          `Usuario con ID ${usuarioId} no encontrado`,
        );
      }

      // 2. Verificar si el permiso existe
      const permiso = await this.permisoRepository.findOneBy({ id: permisoId });
      if (!permiso) {
        return this.customThrowError(
          null,
          'AUT-105-02',
          `Permiso con ID ${permisoId} no encontrado`,
        );
      }

      // 3. Verificar Permiso_Rol: ¿el rol del usuario tiene autoriza=true para este permiso?
      const permisoRol = await this.permisoRolRepository.findOneBy({
        rolId: usuario.rolId,
        permisoId,
      });
      if (permisoRol?.autoriza === true) {
        return this.customSuccessResponse(
          {
            tieneAutorizacion: true,
            fuente: 'rol',
            permisoCodigo: permiso.codigo,
          },
          null,
          HttpStatus.OK,
          'El usuario tiene autorización para este permiso a través de su rol',
          'auth/permisos/verificar-autorizacion',
        );
      }

      // 4. Verificar Permiso_Usuario: ¿el usuario tiene autoriza=true directamente para este permiso?
      const permisoUsuario = await this.permisoUsuarioRepository.findOneBy({
        usuarioId,
        permisoId,
      });
      if (permisoUsuario?.autoriza === true) {
        return this.customSuccessResponse(
          {
            tieneAutorizacion: true,
            fuente: 'usuario',
            permisoCodigo: permiso.codigo,
          },
          null,
          HttpStatus.OK,
          'El usuario tiene autorización directa para este permiso',
          'auth/permisos/verificar-autorizacion',
        );
      }

      // 5. No tiene autorización
      return this.customSuccessResponse(
        {
          tieneAutorizacion: false,
          fuente: null,
          permisoCodigo: permiso.codigo,
        },
        null,
        HttpStatus.OK,
        'El usuario NO tiene autorización para este permiso (ni por rol ni directamente)',
        'auth/permisos/verificar-autorizacion',
      );
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        error.statusCode &&
        error.success === false
      ) {
        throw error;
      }
      this.customThrowError(
        error,
        'AUT-105',
        'Error al verificar autorización del permiso',
      );
    }
  }

  /**
   * Los permisos cambian los botones y acciones visibles de la UI dinámica:
   * cada mutación invalida el ETag global de UI.
   */
  private async incrementarVersionUi(manager: EntityManager): Promise<void> {
    const repo = manager.getRepository(UiVersionConfig);
    const actual = await repo.findOne({ where: { id: 1 } });
    if (actual) {
      actual.version = (actual.version ?? 1) + 1;
      await repo.save(actual);
      return;
    }
    await repo.save(repo.create({ id: 1, version: 2 }));
  }
}
