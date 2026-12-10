import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Cuerpo (sección) de una pantalla. Una pantalla puede tener varios cuerpos,
 * lo que permite pantallas más extensas. Cada cuerpo declara su endpoint de
 * datos y, opcionalmente, el permiso que lo hace visible.
 */
@Entity({ schema: 'ui', name: 'UiCuerpo' })
@Index('UQ_UiCuerpo_pantallaCodigo', ['pantallaId', 'codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_UiCuerpo_pantallaId', ['pantallaId'])
@Index('IX_UiCuerpo_permisoId', ['permisoId'])
export class UiCuerpo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  pantallaId!: string;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 160, nullable: true })
  titulo?: string | null;

  @Column({ type: 'varchar', length: 20 })
  tipo!: 'TABLA' | 'COMPONENTE';

  @Column({ type: 'varchar', length: 120, nullable: true })
  componenteCodigo?: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  endpointDatos?: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  metodoDatos?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | null;

  @Column({ type: 'bit', default: true })
  paginado!: boolean;

  @Column({ type: 'varchar', length: 80, nullable: true })
  campoIdFila?: string | null;

  @Column({ type: 'varchar', length: 80, default: 'metadata.total' })
  campoTotal?: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  ordenPorDefecto?: string | null;

  @Column({ type: 'nvarchar', length: 'max', nullable: true })
  paramsFijosJson?: string | null;

  @Column({ type: 'uuid', nullable: true })
  permisoId?: string | null;

  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'bit', default: false })
  esPredeterminado!: boolean;

  @Column({ type: 'bit', default: true })
  visible!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
