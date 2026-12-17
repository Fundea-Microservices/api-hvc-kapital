import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CatalogoOpciones } from './catalogos/catalogo-opciones.entity';

@Entity({ schema: 'auth', name: 'Sede' })
export class Sede {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'nvarchar', length: 150 })
  nombre!: string;

  @Column({ name: 'paisId', type: 'uuid', nullable: true })
  paisId?: string | null;

  @ManyToOne(() => CatalogoOpciones, { nullable: true })
  @JoinColumn({ name: 'paisId', foreignKeyConstraintName: 'FK_Sede_Pais' })
  pais?: CatalogoOpciones | null;

  @Column({ name: 'departamentoId', type: 'uuid', nullable: true })
  departamentoId?: string | null;

  @ManyToOne(() => CatalogoOpciones, { nullable: true })
  @JoinColumn({
    name: 'departamentoId',
    foreignKeyConstraintName: 'FK_Sede_Departamento',
  })
  departamento?: CatalogoOpciones | null;

  @Column({ name: 'municipioId', type: 'uuid', nullable: true })
  municipioId?: string | null;

  @ManyToOne(() => CatalogoOpciones, { nullable: true })
  @JoinColumn({
    name: 'municipioId',
    foreignKeyConstraintName: 'FK_Sede_Municipio',
  })
  municipio?: CatalogoOpciones | null;

  // Columnas legadas de texto (dual-write desde los catálogos).
  @Column({ name: 'departamentoLegado', type: 'nvarchar', length: 100, nullable: true })
  departamentoLegado?: string | null;

  @Column({ name: 'municipioLegado', type: 'nvarchar', length: 100, nullable: true })
  municipioLegado?: string | null;

  @Column({ name: 'correoElectronico', type: 'nvarchar', length: 150, nullable: true })
  correoElectronico?: string | null;

  @Column({ name: 'operadorAutorizado', type: 'nvarchar', length: 150, nullable: true })
  operadorAutorizado?: string | null;

  @Column({ type: 'nvarchar', length: 20, nullable: true })
  telefono?: string | null;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  direccion?: string | null;

  @Column({ type: 'bit', default: false })
  central!: boolean;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  created_at!: Date;
}
