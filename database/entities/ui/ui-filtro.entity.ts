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
 * Filtro de la barra de búsqueda de una pantalla.
 *
 * Sin `tooltip` ni `permisoId` (decisión de diseño): la visibilidad de la barra
 * se controla en `UiPantalla.mostrarFiltros`. Las opciones se resuelven
 * reutilizando los endpoints existentes según `fuenteTipo`:
 * CATALOGO (`/catalogos/codigo/:codigo/opciones`), MODULO (`/modulos`),
 * FUNCIONALIDAD (`/config/funcionalidades`) o un ENDPOINT propio.
 */
@Entity({ schema: 'ui', name: 'UiFiltro' })
@Index('UQ_UiFiltro_pantallaCodigo', ['pantallaId', 'codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
@Index('IX_UiFiltro_pantallaId', ['pantallaId'])
@Index('IX_UiFiltro_dependerDeFiltroId', ['dependerDeFiltroId'])
export class UiFiltro {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  pantallaId!: string;

  /** Cuerpo/pestaña al que pertenece el filtro. NULL = global de la pantalla. */
  @Column({ type: 'uuid', nullable: true })
  cuerpoId?: string | null;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 120 })
  etiqueta!: string;

  @Column({ type: 'varchar', length: 30 })
  tipoControl!:
    | 'SELECT'
    | 'SELECT_MULTIPLE'
    | 'TEXTO'
    | 'NUMERO'
    | 'BOOLEAN'
    | 'FECHA'
    | 'RANGO_FECHA';

  @Column({ type: 'varchar', length: 80 })
  campoQuery!: string;

  @Column({ type: 'varchar', length: 15, default: 'EQ' })
  operador!: 'EQ' | 'LIKE' | 'IN' | 'BETWEEN' | 'GTE' | 'LTE' | 'BOOLEAN';

  @Column({ type: 'int', default: 0 })
  orden!: number;

  @Column({ type: 'int', nullable: true })
  anchoPx?: number | null;

  @Column({ type: 'nvarchar', length: 160, nullable: true })
  placeholder?: string | null;

  @Column({ type: 'varchar', length: 20 })
  fuenteTipo!:
    'CATALOGO' | 'MODULO' | 'FUNCIONALIDAD' | 'ENDPOINT' | 'DEPENDIENTE';

  @Column({ type: 'varchar', length: 160, nullable: true })
  fuenteRef?: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  fuenteValorCampo?: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  fuenteTextoCampo?: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  valorPorDefecto?: string | null;

  @Column({ type: 'uuid', nullable: true })
  dependerDeFiltroId?: string | null;

  @Column({ type: 'bit', default: true })
  limpiarSiNoCoincide!: boolean;

  @Column({ type: 'bit', default: true })
  visible!: boolean;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
