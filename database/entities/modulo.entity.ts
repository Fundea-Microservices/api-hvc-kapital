import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Funcionalidad } from './funcionalidad.entity';

/**
 * Módulo funcional de primer nivel (MOD_EMISOR, MOD_INVERSIONISTAS,
 * MOD_OPERACIONES, MOD_SISTEMA, ...). Agrupa funcionalidades que concentran
 * parámetros de configuración (`Config`) y catálogos maestros (`Catalogo`).
 *
 * Vive en el esquema `config` junto al resto de la configuración maestra.
 */
@Entity({ schema: 'config', name: 'Modulo' })
// Código único entre los registros vivos: uno eliminado lógicamente puede
// volver a crearse con el mismo código.
@Index('UQ_Modulo_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
export class Modulo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Clave natural e inmutable para seeds (ej. MOD_SISTEMA). */
  @Column({ type: 'varchar', length: 50, nullable: false })
  codigo!: string;

  /** Nombre visible en la UI (ej. "Sistema"). */
  @Column({ type: 'nvarchar', length: 100, nullable: false })
  nombre!: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  descripcion?: string | null;

  /** Orden de despliegue en selectores y listas. */
  @Column({ type: 'int', default: 0 })
  orden!: number;

  /**
   * Reservado para la futura relación con `Menu.id`. Sin FK en esta fase,
   * por eso se guarda como texto.
   */
  @Column({ type: 'varchar', length: 36, nullable: true })
  menuId?: string | null;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({
    type: 'datetime2',
    default: () => 'CURRENT_TIMESTAMP',
    name: 'created_at',
  })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;

  @OneToMany(() => Funcionalidad, (funcionalidad) => funcionalidad.modulo)
  funcionalidades?: Funcionalidad[];
}