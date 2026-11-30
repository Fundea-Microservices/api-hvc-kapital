import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Config } from './config.entity';
import { Modulo } from './modulo.entity';
import { Catalogo } from './catalogos/catalogo.entity';

/**
 * Funcionalidad de segundo nivel: agrupa parámetros (`Config`) y catálogos
 * maestros (`Catalogo`) dentro de un módulo. Cada funcionalidad pertenece a un
 * único módulo, de modo que `Config.funcionalidadId` resuelve el módulo sin
 * duplicar `moduloId` en `Config`.
 */
@Entity({ schema: 'config', name: 'Funcionalidad' })
@Index('UQ_Funcionalidad_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_Funcionalidad_moduloId', ['moduloId'])
export class Funcionalidad {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: false })
  moduloId!: string;

  @ManyToOne(() => Modulo, (modulo) => modulo.funcionalidades, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'moduloId',
    foreignKeyConstraintName: 'FK_Funcionalidad_Modulo',
  })
  modulo?: Modulo;

  /** Clave natural e inmutable para seeds (ej. POL_REGLAS_GENERALES). */
  @Column({ type: 'varchar', length: 60, nullable: false })
  codigo!: string;

  /** Nombre visible en la UI (ej. "Reglas Generales"). */
  @Column({ type: 'nvarchar', length: 120, nullable: false })
  nombre!: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  descripcion?: string | null;

  /** Orden de despliegue dentro de su módulo. */
  @Column({ type: 'int', default: 0 })
  orden!: number;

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

  @OneToMany(() => Config, (config) => config.funcionalidad)
  configs?: Config[];

  @OneToMany(() => Catalogo, (catalogo) => catalogo.funcionalidad)
  catalogos?: Catalogo[];
}