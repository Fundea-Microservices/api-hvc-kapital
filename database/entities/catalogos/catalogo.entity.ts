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
import { Funcionalidad } from '../funcionalidad.entity';
import { CatalogoOpciones } from './catalogo-opciones.entity';

/**
 * Catálogo maestro jerárquico.
 *
 * `catalogoPadreId = NULL` => catálogo raíz (sus opciones no llevan opción
 * padre). `catalogoPadreId` con valor => catálogo hijo: cada opción debe
 * apuntar a una opción del catálogo padre. La integridad cruzada se garantiza
 * con los triggers `TR_Catalogo_IntegridadJerarquia` y
 * `TR_CatalogoOpciones_IntegridadJerarquia` y con las validaciones de
 * `CatalogosService` / `CatalogoOpcionesService`.
 */
@Entity({ schema: 'config', name: 'Catalogo' })
// El código es único entre los catálogos vivos.
@Index('UQ_Catalogo_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_Catalogo_funcionalidadId', ['funcionalidadId'])
@Index('IX_Catalogo_catalogoPadreId', ['catalogoPadreId'])
export class Catalogo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: false })
  funcionalidadId!: string;

  @ManyToOne(() => Funcionalidad, (funcionalidad) => funcionalidad.catalogos, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'funcionalidadId',
    foreignKeyConstraintName: 'FK_Catalogo_Funcionalidad',
  })
  funcionalidad?: Funcionalidad;

  @Column({ type: 'uuid', nullable: true })
  catalogoPadreId?: string | null;

  @ManyToOne(() => Catalogo, (catalogo) => catalogo.catalogosHijos, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'catalogoPadreId',
    foreignKeyConstraintName: 'FK_Catalogo_CatalogoPadre',
  })
  catalogoPadre?: Catalogo | null;

  @OneToMany(() => Catalogo, (catalogo) => catalogo.catalogoPadre)
  catalogosHijos?: Catalogo[];

  /** Código único global (ej. CASA_CENTRAL, PAIS, MONEDA). */
  @Column({ type: 'varchar', length: 30, nullable: false })
  codigo!: string;

  /** Nombre del catálogo (ej. "Tipo de Producto"). */
  @Column({ type: 'nvarchar', length: 100, nullable: false })
  nombre!: string;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  descripcion?: string | null;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;

  @OneToMany(() => CatalogoOpciones, (opcion) => opcion.catalogo)
  opciones?: CatalogoOpciones[];
}