import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Funcionalidad } from './funcionalidad.entity';

export enum TipoConfiguracion {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  ARRAY = 'array',
  OBJECT = 'object',
}

@Entity({ schema: 'auth', name: 'config' })
@Index('IX_Config_funcionalidadId', ['funcionalidadId'])
export class Config {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /**
   * Funcionalidad a la que pertenece el parámetro. El módulo se resuelve
   * atravesando `funcionalidad.moduloId`; no se duplica en esta tabla.
   */
  @Column({ type: 'uuid', nullable: false })
  funcionalidadId!: string;

  @ManyToOne(() => Funcionalidad, (funcionalidad) => funcionalidad.configs, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'funcionalidadId',
    foreignKeyConstraintName: 'FK_Config_Funcionalidad',
  })
  funcionalidad?: Funcionalidad;

  @Column({ type: 'varchar', length: 50, nullable: false })
  llave!: string;

  @Column({ type: 'varchar', length: 1000, nullable: false })
  valor!: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  tipo!: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  descripcion?: string;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', name: 'created_at' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime', nullable: true })
  deleted_at?: Date;

}
