import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../usuario.entity';

/**
 * Bitácora inmutable (append-only) de la configuración UI.
 *
 * `usuarioId` es el SOLICITANTE de la operación. Si el permiso requiere
 * autorización, el flujo 428 registra además el evento en
 * `auth.BitacoraAutorizacion` con solicitante y autorizador.
 */
@Entity({ schema: 'ui', name: 'UiBitacoraConfig' })
@Index('IX_UiBitacoraConfig_registroId', ['registroId'])
@Index('IX_UiBitacoraConfig_usuarioId', ['usuarioId'])
@Index('IX_UiBitacoraConfig_created_at', ['created_at'])
@Index('IX_UiBitacoraConfig_entidad', ['entidad'])
export class UiBitacoraConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 40 })
  entidad!: string;

  @Column({ type: 'nvarchar', length: 80 })
  registroId!: string;

  @Column({ type: 'varchar', length: 20 })
  accion!: 'INSERT' | 'UPDATE' | 'SOFT_DELETE';

  @Column({ type: 'nvarchar', length: 'max', nullable: true })
  versionAnterior?: string | null;

  @Column({ type: 'nvarchar', length: 'max', nullable: true })
  versionNueva?: string | null;

  @Column({ type: 'uuid', nullable: true })
  usuarioId?: string | null;

  @ManyToOne(() => Usuario, {
    onDelete: 'NO ACTION',
    onUpdate: 'NO ACTION',
    nullable: true,
  })
  @JoinColumn({ name: 'usuarioId' })
  usuario?: Usuario | null;

  @CreateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  created_at!: Date;
}
