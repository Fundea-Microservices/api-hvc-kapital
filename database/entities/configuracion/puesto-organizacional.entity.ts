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
import { CatalogoOpciones } from '../catalogos/catalogo-opciones.entity';

/**
 * Puesto dentro de la estructura organizacional.
 *
 * Es independiente de `auth.puesto` y de `Usuario.puestoId` (decisión D4):
 * por ahora solo alimenta el organigrama y sus catálogos maestros.
 *
 * Reglas de integridad:
 * - `areaId`, `nivelJerarquicoId` y `tipoLineaId` referencian opciones de los
 *   catálogos AREA_UNIDAD, NIVEL_JERARQUICO y TIPO_LINEA respectivamente.
 * - `puestoSuperiorId` y `puestoSuplenteId` son auto-referencias NO ACTION.
 * - El código es único solo entre los registros vivos.
 */
@Entity({ schema: 'config', name: 'PuestoOrganizacional' })
@Index('UQ_PuestoOrganizacional_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_PuestoOrganizacional_areaId', ['areaId'])
@Index('IX_PuestoOrganizacional_nivelJerarquicoId', ['nivelJerarquicoId'])
@Index('IX_PuestoOrganizacional_tipoLineaId', ['tipoLineaId'])
@Index('IX_PuestoOrganizacional_puestoSuperiorId', ['puestoSuperiorId'])
@Index('IX_PuestoOrganizacional_puestoSuplenteId', ['puestoSuplenteId'])
@Index('IX_PuestoOrganizacional_activo', ['activo'])
export class PuestoOrganizacional {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Identificador funcional único entre los vivos (ej. PST-GOB-01). */
  @Column({ type: 'varchar', length: 20, nullable: false })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 150, nullable: false })
  nombre!: string;

  /** FK a `CatalogoOpciones.id` del catálogo AREA_UNIDAD. */
  @Column({ type: 'uuid', nullable: false })
  areaId!: string;

  @ManyToOne(() => CatalogoOpciones, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'areaId',
    foreignKeyConstraintName: 'FK_PuestoOrganizacional_Area',
  })
  area?: CatalogoOpciones;

  /** FK a `CatalogoOpciones.id` del catálogo NIVEL_JERARQUICO. */
  @Column({ type: 'uuid', nullable: false })
  nivelJerarquicoId!: string;

  @ManyToOne(() => CatalogoOpciones, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'nivelJerarquicoId',
    foreignKeyConstraintName: 'FK_PuestoOrganizacional_NivelJerarquico',
  })
  nivelJerarquico?: CatalogoOpciones;

  /** FK a `CatalogoOpciones.id` del catálogo TIPO_LINEA. */
  @Column({ type: 'uuid', nullable: false })
  tipoLineaId!: string;

  @ManyToOne(() => CatalogoOpciones, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'tipoLineaId',
    foreignKeyConstraintName: 'FK_PuestoOrganizacional_TipoLinea',
  })
  tipoLinea?: CatalogoOpciones;

  /** Puesto del que depende jerárquicamente; NULL solo en el nivel raíz. */
  @Column({ type: 'uuid', nullable: true })
  puestoSuperiorId?: string | null;

  @ManyToOne(() => PuestoOrganizacional, (puesto) => puesto.subordinados, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'puestoSuperiorId',
    foreignKeyConstraintName: 'FK_PuestoOrganizacional_PuestoSuperior',
  })
  puestoSuperior?: PuestoOrganizacional | null;

  @OneToMany(() => PuestoOrganizacional, (puesto) => puesto.puestoSuperior)
  subordinados?: PuestoOrganizacional[];

  /** Puesto que cubre temporalmente al titular; opcional. */
  @Column({ type: 'uuid', nullable: true })
  puestoSuplenteId?: string | null;

  @ManyToOne(() => PuestoOrganizacional, (puesto) => puesto.suplencias, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'puestoSuplenteId',
    foreignKeyConstraintName: 'FK_PuestoOrganizacional_PuestoSuplente',
  })
  puestoSuplente?: PuestoOrganizacional | null;

  @OneToMany(() => PuestoOrganizacional, (puesto) => puesto.puestoSuplente)
  suplencias?: PuestoOrganizacional[];

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
