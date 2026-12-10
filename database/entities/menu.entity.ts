import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
  UpdateDateColumn
} from 'typeorm';
import { Acceso } from './acceso.entity';

@Entity({ schema: 'auth', name: 'menu' })
export class Menu {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'nvarchar', length: 30 })
  label!: string;

  /**
   * Jerarquía estructural para breadcrumb. NULL = menú principal.
   * La navegación por rol sigue resolviéndose con `Acceso.mainMenuId`.
   */
  @Column({ type: 'uuid', nullable: true })
  parentMenuId?: string | null;

  @ManyToOne(() => Menu, (menu) => menu.hijos, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({
    name: 'parentMenuId',
    foreignKeyConstraintName: 'FK_Menu_ParentMenu',
  })
  parentMenu?: Menu | null;

  @OneToMany(() => Menu, (menu) => menu.parentMenu)
  hijos?: Menu[];

  /** Orden estructural dentro del menú padre. */
  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'nvarchar', length: 255, nullable: true })
  descripcion?: string | null;

  @Column({ type: 'nvarchar', length: 200, nullable: true })
  pathApp?: string | null;
  
  @Column({ type: 'nvarchar', length: 200, nullable: true })
  pathWeb?: string | null;

  @Column({ type: 'nvarchar', length: 80 })
  icono!: string;

  @Column({ type: 'nvarchar', length: 30, nullable: true })
  color?: string | null;

  @Column({ type: 'bit', default: true })
  principal!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  /**
   * Códigos de auth.TipoUsuario separados por coma que pueden ver la opción.
   * NULL = sin filtro por tipo, igual que config.Carousel.tiposUsuario.
   */
  @Column({ type: 'nvarchar', length: 'MAX', nullable: true })
  tiposUsuario?: string | null;

  @OneToMany(() => Acceso, acceso => acceso.menu)
  accesos!: Acceso[];

  @CreateDateColumn({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', name: 'created_at' })
  created_at!: Date;
  
  @UpdateDateColumn({ type: 'datetime', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime', nullable: true })
  deleted_at?: Date;
}