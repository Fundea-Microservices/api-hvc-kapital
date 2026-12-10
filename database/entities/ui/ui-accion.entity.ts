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
 * Acción reutilizable que ejecuta un `UiBoton`.
 *
 * `ejecucion = SERVIDOR` solo se almacena como metadata: la ejecución real la
 * realiza la pantalla cuando ya está implementada. Los endpoints que requieren
 * autorización siguen usando el flujo 428 existente.
 */
@Entity({ schema: 'ui', name: 'UiAccion' })
@Index('UQ_UiAccion_codigo', ['codigo'], {
  unique: true,
  where: '[deleted_at] IS NULL',
})
export class UiAccion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 80 })
  codigo!: string;

  @Column({ type: 'nvarchar', length: 300, nullable: true })
  descripcion?: string | null;

  @Column({ type: 'varchar', length: 40 })
  tipo!:
    | 'ABRIR_MODAL'
    | 'NAVEGAR'
    | 'DESCARGAR'
    | 'CAMBIAR_CUERPO'
    | 'EJECUTAR_ENDPOINT'
    | 'ALTERNAR_ESTADO'
    | 'CONFIRMAR_ELIMINACION';

  @Column({ type: 'varchar', length: 20, default: 'CLIENTE' })
  ejecucion!: 'CLIENTE' | 'SERVIDOR';

  @Column({ type: 'varchar', length: 120, nullable: true })
  manejadorCodigo?: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  endpoint?: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  metodoHttp?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | null;

  @Column({ type: 'nvarchar', length: 'max', nullable: true })
  parametrosJson?: string | null;

  @Column({ type: 'bit', default: false })
  requiereConfirmacion!: boolean;

  @Column({ type: 'nvarchar', length: 160, nullable: true })
  confirmacionTitulo?: string | null;

  @Column({ type: 'nvarchar', length: 300, nullable: true })
  confirmacionTexto?: string | null;

  @Column({ type: 'bit', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'datetime2', nullable: true })
  updated_at?: Date;

  @DeleteDateColumn({ type: 'datetime2', nullable: true })
  deleted_at?: Date;
}
