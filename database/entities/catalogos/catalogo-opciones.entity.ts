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
import { Catalogo } from './catalogo.entity';

/**
 * Opción (valor) de un catálogo maestro.
 *
 * Doble jerarquía reflejada: si el catálogo es raíz (`catalogoPadreId IS NULL`)
 * entonces `opcionPadreId` debe ser `NULL`; si el catálogo es hijo,
 * `opcionPadreId` es obligatorio y debe pertenecer al catálogo padre.
 */
@Entity({ schema: 'config', name: 'CatalogoOpciones' })
@Index('UQ_CatalogoOpciones_Catalogo_Codigo', ['catalogoId', 'codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_CatalogoOpciones_catalogoId', ['catalogoId'])
@Index('IX_CatalogoOpciones_opcionPadreId', ['opcionPadreId'])
@Index('IX_CatalogoOpciones_Catalogo_Orden', ['catalogoId', 'orden'])
export class CatalogoOpciones {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: false })
  catalogoId!: string;

  @ManyToOne(() => Catalogo, (catalogo) => catalogo.opciones, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'catalogoId',
    foreignKeyConstraintName: 'FK_CatalogoOpciones_Catalogo',
  })
  catalogo?: Catalogo;

  @Column({ type: 'uuid', nullable: true })
  opcionPadreId?: string | null;

  @ManyToOne(() => CatalogoOpciones, (opcion) => opcion.opcionesHijas, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'opcionPadreId',
    foreignKeyConstraintName: 'FK_CatalogoOpciones_OpcionPadre',
  })
  opcionPadre?: CatalogoOpciones | null;

  @OneToMany(() => CatalogoOpciones, (opcion) => opcion.opcionPadre)
  opcionesHijas?: CatalogoOpciones[];

  /** Único dentro de su mismo catálogo (entre los vivos). */
  @Column({ type: 'varchar', length: 30, nullable: false })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 100, nullable: false })
  nombre!: string;

  /** Posición de despliegue ascendente (>= 1). */
  @Column({ type: 'int', default: 1 })
  orden!: number;

  /** Opción predeterminada dentro de su rama `(catalogoId, opcionPadreId)`. */
  @Column({ type: 'bit', default: false })
  porDefecto!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}