import { TransformFnParams } from 'class-transformer';
import { HttpStatus } from '@nestjs/common';

/** Códigos de catálogo/opción: mayúsculas, dígitos, punto, guion y guion bajo. */
export const CATALOGO_CODIGO_REGEX = /^[A-Z0-9_.-]+$/;

export const toCodigoCatalogo = ({ value }: TransformFnParams) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export const CATALOGO_ERROR_CODES = {
  CODIGO_DUPLICADO: 'CAT-ERR-01',
  JERARQUIA_CATALOGO: 'CAT-ERR-02',
  JERARQUIA_OPCION: 'CAT-ERR-03',
  DEPENDENCIAS: 'CAT-ERR-04',
  CAMBIO_PADRE_CON_OPCIONES: 'CAT-ERR-05',
  NO_ENCONTRADO: 'CAT-ERR-06',
} as const;

/**
 * Traduce una excepción de SQL Server (triggers de integridad jerárquica o
 * índices únicos) al formato de error de negocio de `BaseService`.
 */
export function traducirErrorSql(error: unknown): {
  statusCode: number;
  success: false;
  message: string;
} | null {
  const numero = extraerNumeroError(error);
  if (numero === null) return null;

  const mensajes: Record<number, { codigo: string; mensaje: string }> = {
    51001: {
      codigo: CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
      mensaje:
        'Una opción de catálogo no puede referenciarse a sí misma como opción padre.',
    },
    51002: {
      codigo: CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
      mensaje:
        'Un catálogo raíz (sin catálogo padre) no permite asignar una opción padre.',
    },
    51003: {
      codigo: CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
      mensaje:
        'Debe seleccionar una Opción Padre válida para este catálogo hijo.',
    },
    51004: {
      codigo: CATALOGO_ERROR_CODES.JERARQUIA_OPCION,
      mensaje:
        'La Opción Padre seleccionada no existe o no pertenece al Catálogo Padre correspondiente.',
    },
    51005: {
      codigo: CATALOGO_ERROR_CODES.JERARQUIA_CATALOGO,
      mensaje: 'Un catálogo no puede ser padre de sí mismo.',
    },
    51006: {
      codigo: CATALOGO_ERROR_CODES.CAMBIO_PADRE_CON_OPCIONES,
      mensaje:
        'No es posible modificar el Catálogo Padre mientras el catálogo tenga opciones registradas. Elimine o depure primero sus opciones.',
    },
    2601: {
      codigo: CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
      mensaje: 'El código ya existe entre los registros vigentes.',
    },
    2627: {
      codigo: CATALOGO_ERROR_CODES.CODIGO_DUPLICADO,
      mensaje: 'El código ya existe entre los registros vigentes.',
    },
  };

  const encontrado = mensajes[numero];
  if (!encontrado) return null;

  return {
    statusCode: HttpStatus.BAD_REQUEST,
    success: false,
    message: `(${encontrado.codigo}) ${encontrado.mensaje}`,
  };
}

function extraerNumeroError(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;

  const candidato = error as {
    number?: number;
    driverError?: { number?: number; info?: { number?: number } };
    originalError?: { info?: { number?: number } };
  };

  return (
    candidato.number ??
    candidato.driverError?.number ??
    candidato.driverError?.info?.number ??
    candidato.originalError?.info?.number ??
    null
  );
}