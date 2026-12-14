import { AsyncLocalStorage } from 'async_hooks';

export interface ExecutionContextState {
  isAuthorizedExecution: boolean;
  permisoCodigo?: string;
  /**
   * Usuario que origina la operación. Se propaga desde el request autenticado y
   * desde el ejecutor con autorización para que la auditoría registre siempre
   * al solicitante, incluso cuando el handler se invoca sin `request.user`.
   */
  usuarioId?: string;
}

export const ExecutionContextCls = new AsyncLocalStorage<ExecutionContextState>();