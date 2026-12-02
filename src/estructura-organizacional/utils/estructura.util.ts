import { HttpStatus } from '@nestjs/common';
import { TransformFnParams } from 'class-transformer';

/** Códigos de catálogo maestro requeridos por la estructura organizacional. */
export const CATALOGOS_ESTRUCTURA = {
  AREA: 'AREA_UNIDAD',
  NIVEL: 'NIVEL_JERARQUICO',
  TIPO_LINEA: 'TIPO_LINEA',
} as const;

/** Código de nivel jerárquico del puesto raíz. */
export const NIVEL_RAIZ = 'DIRECTIVO';

/** Código de línea punteada de asesoría / comité. */
export const TIPO_LINEA_PUNTEADA = 'PUNTEADA';

/** Código de nivel operativo, excluido de la línea punteada. */
export const NIVEL_OPERATIVO = 'OPERATIVO';

/** Formato de código: alfanumérico en mayúsculas y guiones, máx. 20. */
export const PUESTO_CODIGO_REGEX = /^[A-Z0-9-]+$/;

export const toCodigoPuesto = ({ value }: TransformFnParams) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export const ESTRUCTURA_ERROR_CODES = {
  JERARQUIA: 'ORG-ERR-001',
  CODIGO: 'ORG-ERR-002',
  TIPO_LINEA_NIVEL: 'ORG-ERR-003',
  CICLO: 'ORG-ERR-004',
  NO_ENCONTRADO: 'ORG-ERR-005',
  DEPENDENCIAS: 'ORG-ERR-006',
  CATALOGO_INVALIDO: 'ORG-ERR-007',
  SUPLENTE_INVALIDO: 'ORG-ERR-008',
} as const;

export const errorEstructura = (codigo: string, mensaje: string): never => {
  throw {
    statusCode: HttpStatus.BAD_REQUEST,
    success: false,
    message: `(${codigo}) ${mensaje}`,
  };
};

/** Traduce índices únicos de SQL Server al error de negocio de código. */
export function traducirErrorSqlEstructura(error: unknown): {
  statusCode: number;
  success: false;
  message: string;
} | null {
  const numero = extraerNumeroError(error);
  if (numero !== 2601 && numero !== 2627) return null;

  return {
    statusCode: HttpStatus.BAD_REQUEST,
    success: false,
    message: `(${ESTRUCTURA_ERROR_CODES.CODIGO}) El código del puesto ya existe entre los registros vigentes.`,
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
