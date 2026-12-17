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
 * Pantalla configurable del frontend dinámico.
 *
 * Relación 1:1 opcional con `auth.Menu` (un menú/submenú puede tener como
 * máximo una pantalla viva). Una pantalla puede tener varios `UiCuerpo`.
 */
@Entity({ schema: 'ui', name: 'UiPantalla' })
@Index('UQ_UiPantalla_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('UQ_UiPantalla_menuId', ['menuId'], {
  unique: true,
  where: '[menuId] IS NOT NULL AND [deleted_at] IS NULL',
})
@Index('IX_UiPantalla_menuId', ['menuId'])
@Index('IX_UiPantalla_activo', ['activo'])
export class UiPantalla {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'uuid', nullable: true })
  menuId?: string | null;

  @Column({ type: 'varchar', length: 20, default: 'GENERICA' })
  tipo!: 'GENERICA' | 'ESPECIAL';

  @Column({ type: 'varchar', length: 30, default: 'CRUD_ESTANDAR' })
  layout!:
    | 'CRUD_ESTANDAR'
    | 'DOS_PANELES'
    | 'SOLO_LECTURA'
    | 'FORMULARIO'
    | 'PESTANAS'
    | 'PERSONALIZADO';

  @Column({ type: 'varchar', length: 120, nullable: true })
  componenteCodigo?: string | null;

  @Column({ type: 'nvarchar', length: 160, nullable: true })
  tituloOverride?: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  iconoOverride?: string | null;

  @Column({ type: 'bit', default: true })
  mostrarBreadcrumb!: boolean;

  @Column({ type: 'bit', default: true })
  mostrarEncabezado!: boolean;

  @Column({ type: 'bit', default: true })
  mostrarFiltros!: boolean;

  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'bit', default: true })
  visible!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  /** Versión de la fila para concurrencia optimista del editor de módulos. */
  @Column({ type: 'int', default: 1 })
  version!: number;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
