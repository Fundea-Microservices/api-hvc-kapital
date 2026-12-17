import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn
} from 'typeorm';
import { Rol } from './rol.entity';
import { PuestoOrganizacional } from './configuracion/puesto-organizacional.entity';
import { Sucursal } from './sucursal.entity';
import { PermisoUsuario } from './permisos/permiso-usuario.entity';

@Entity({ schema: 'auth', name: 'usuario' })
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 250 })
  nombreCompleto!: string;

  @Column({ type: 'varchar', length: 50 })
  nombre1!: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nombre2?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nombre3?: string;

  @Column({ type: 'varchar', length: 50 })
  apellido1!: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  apellido2?: string;

  @Column({ type: 'varchar', length: 50, nullable: true })
  apellido3?: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  documento?: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  tipoDocumento?: string;

  @Column({ type: 'uuid', nullable: true })
  sexoId?: string | null;

  @Column({ type: 'nvarchar', length: 30, nullable: true })
  identificacionTributaria?: string | null;

  @Column({ type: 'date', nullable: true })
  fechaNacimiento?: string | null;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  direccion?: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  codigoEmpleado?: string | null;

  @Column({ type: 'uuid', nullable: true })
  areaId?: string | null;

  @Column({ type: 'date', nullable: true })
  fechaIngreso?: string | null;

  @Column({ type: 'uuid', nullable: true })
  paisId?: string | null;

  @Column({ type: 'uuid', nullable: true })
  departamentoId?: string | null;

  @Column({ type: 'uuid', nullable: true })
  municipioId?: string | null;

  @Column({ type: 'varchar', length: 50, unique: true })
  userName!: string;
  
  @Column({ type: 'varchar', length: 200 , select:false })
  clave!: string;

  @Column({ type: 'varchar', length: 60, unique: true })
  correo!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  telefono?: string;

  @Column({ type: 'varchar', length: 50, nullable: true, default: 'Local' })
  metodoAutenticacion?: string;

  @Column({ type: 'varchar', length: 350, nullable: true })
  fotoUrl?: string;

  @CreateDateColumn({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP'})
  lastPasswordUpdate!: Date;

  @Column({ type: 'text', nullable: true })
  huella?: string;
  
  @Column({ type: 'varchar', length: 64, nullable: true, unique: true, select:false })
  auth_code?: string | null;

  @Column({ type: 'bit', default: false })
  autoriza!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  // Credencial con la que la app enrola un equipo. select:false para que no
  // viaje en /auth/me ni en los listados de usuarios.
  @Column({
    name: 'CodigoEnrolamiento',
    type: 'varchar',
    length: 50,
    nullable: true,
    select: false,
  })
  codigoEnrolamiento?: string | null;

  // Primer ingreso: la app fuerza el cambio de clave antes del dashboard.
  @Column({ name: 'RequiereCambioPassword', type: 'bit', default: false })
  requiereCambioPassword!: boolean;

  // Codigo de auth.TipoUsuario (EMPLEADO, INVERSOR...). Filtra el carrusel.
  @Column({ name: 'TipoUsuario', type: 'varchar', length: 50, nullable: true })
  tipoUsuario?: string | null;

  @Column({ type: 'uuid', nullable: false })
  rolId!: string;

  @ManyToOne(() => Rol, rol => rol.usuarios, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'rolId' }) // Relación usando la columna orderId
  rol?: Rol;

  @Column({ type: 'uuid', nullable: true })
  puestoId?: string | null;

  @ManyToOne(() => PuestoOrganizacional, { onDelete: 'NO ACTION', nullable: true })
  @JoinColumn({
    name: 'puestoId',
    foreignKeyConstraintName: 'FK_Usuario_PuestoOrganizacional',
  })
  puesto?: PuestoOrganizacional | null;

  @Column({ type: 'uuid', nullable: true })
  sucursalId?: string | null;

  @ManyToOne(() => Sucursal, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'sucursalId' })
  sucursal?: Sucursal;

  @OneToMany(() => PermisoUsuario, permisoUsuario => permisoUsuario.usuario)
  permisosUsuario!: PermisoUsuario[];

  @CreateDateColumn({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP'})
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime', nullable: true })
  deleted_at?: Date;
}