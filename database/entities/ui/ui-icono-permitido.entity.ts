import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Whitelist de íconos Lucide válidos para la configuración UI.
 *
 * No tiene borrado lógico: el nombre del ícono es la PK y se elimina
 * físicamente (solo si ningún elemento configurado lo está usando).
 */
@Entity({ schema: 'ui', name: 'UiIconoPermitido' })
export class UiIconoPermitido {
  @PrimaryColumn({ type: 'varchar', length: 80 })
  nombre!: string;

  @Column({ type: 'bit', default: true })
  activo!: boolean;
}
