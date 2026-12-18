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
 * Columna de un `UiCuerpo` de tipo TABLA.
 *
 * `permisoId` es opcional: si viene informado, el runtime solo incluye la
 * columna cuando el usuario tenga ese permiso efectivo.
 */
@Entity({ schema: 'ui', name: 'UiTablaColumna' })
@Index('UQ_UiTablaColumna_cuerpoCodigo', ['cuerpoId', 'codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_UiTablaColumna_cuerpoId', ['cuerpoId'])
@Index('IX_UiTablaColumna_permisoId', ['permisoId'])
export class UiTablaColumna {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  cuerpoId!: string;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 120 })
  etiqueta!: string;

  @Column({ type: 'varchar', length: 20 })
  origen!: 'INDICE' | 'CAMPO' | 'LOOKUP' | 'ACCIONES';

  @Column({ type: 'varchar', length: 80, nullable: true })
  campoCodigo?: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  lookupRef?: string | null;

  @Column({ type: 'varchar', length: 20, default: 'TEXTO' })
  tipoDato!:
    | 'TEXTO'
    | 'NUMERO'
    | 'MONEDA'
    | 'FECHA'
    | 'BOOLEAN_SWITCH'
    | 'BADGE'
    | 'CODIGO'
    | 'ICONO';

  @Column({ type: 'varchar', length: 10, default: 'IZQ' })
  alineacion!: 'IZQ' | 'CENTRO' | 'DER';

  @Column({ type: 'int', nullable: true })
  anchoPx?: number | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  formateadorCodigo?: string | null;

  @Column({ type: 'bit', default: true })
  visible!: boolean;

  @Column({ type: 'uuid', nullable: true })
  permisoId?: string | null;

  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
