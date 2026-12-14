import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * Singleton de versionado global de la configuración UI.
 *
 * Se incrementa en la misma transacción que cada escritura administrativa y
 * se expone como `ETag` en el runtime para invalidar cachés del frontend.
 */
@Entity({ schema: 'ui', name: 'UiVersionConfig' })
export class UiVersionConfig {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'int', default: 1 })
  version!: number;

  @UpdateDateColumn({ type: 'datetime2', default: () => 'getdate()' })
  updated_at!: Date;
}
