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
 * Botón de una pantalla.
 *
 * `permisoId` es la fuente única de verdad de visibilidad: el runtime resuelve
 * los permisos efectivos del usuario y excluye del payload los botones cuyo
 * permiso no tenga concedido. Un botón sin `permisoId` es puramente de UI.
 */
@Entity({ schema: 'ui', name: 'UiBoton' })
@Index('UQ_UiBoton_pantallaCodigo', ['pantallaId', 'codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_UiBoton_pantallaId', ['pantallaId'])
@Index('IX_UiBoton_accionId', ['accionId'])
@Index('IX_UiBoton_permisoId', ['permisoId'])
export class UiBoton {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  pantallaId!: string;

  /** Cuerpo/pestaña al que pertenece el botón. NULL = global de la pantalla. */
  @Column({ type: 'uuid', nullable: true })
  cuerpoId?: string | null;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 120 })
  etiqueta!: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  icono?: string | null;

  @Column({ type: 'varchar', length: 20, default: 'PRIMARY' })
  variante!: 'PRIMARY' | 'SECONDARY' | 'ACCENT' | 'GOLD' | 'DANGER' | 'GHOST';

  @Column({ type: 'varchar', length: 20 })
  ambito!: 'CABECERA' | 'FILA' | 'MODAL';

  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'uuid' })
  accionId!: string;

  @Column({ type: 'uuid', nullable: true })
  permisoId?: string | null;

  @Column({ type: 'nvarchar', length: 200, nullable: true })
  tooltip?: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  visibleSiCampo?: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  visibleSiOperador?: 'EQ' | 'NEQ' | 'IN' | 'TRUE' | 'FALSE' | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  visibleSiValor?: string | null;

  @Column({ type: 'bit', default: false })
  soloEscritorio!: boolean;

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
