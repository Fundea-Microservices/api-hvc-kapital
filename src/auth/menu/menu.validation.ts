import { HttpException, HttpStatus } from '@nestjs/common';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { Menu } from 'database/entities/menu.entity';
import { UiIconoPermitido } from 'database/entities/ui/ui-icono-permitido.entity';

/** Niveles permitidos: raíz → módulo → submenú. */
export const PROFUNDIDAD_MAXIMA_MENU = 3;

export interface DatosMenuValidados {
  label: string;
  descripcion: string;
  pathApp: string;
  pathWeb: string;
  icono: string;
  color: string;
  principal: boolean;
  parentMenuId: string | null;
  orden: number;
  activo: boolean;
}

/**
 * Normaliza la ruta web al formato usado por el sidebar y el breadcrumb:
 * sin espacios, sin barras duplicadas, con barra inicial y sin barra final.
 * `''` se devuelve como `''` para que la validación decida.
 */
export function normalizarPathWeb(pathWeb?: string | null): string {
  if (!pathWeb) return '';

  const limpio = pathWeb.trim().replace(/\/{2,}/g, '/');
  const sinExtremos = limpio.replace(/^\/+|\/+$/g, '');

  return sinExtremos ? `/${sinExtremos}` : '';
}

export function errorMenu(
  status: number,
  codigo: string,
  mensaje: string,
): never {
  throw new HttpException(
    {
      statusCode: status,
      success: false,
      message: `(${codigo}) ${mensaje}`,
    },
    status,
  );
}

/**
 * Valida y normaliza un menú antes de escribir.
 *
 * Se ejecuta en la misma transacción que la escritura (cuando existe) y se
 * reutiliza desde el endpoint transaccional de módulos para no duplicar reglas.
 */
export async function validarMenu(
  manager: EntityManager,
  datos: Partial<Menu>,
  idActual?: string,
): Promise<DatosMenuValidados> {
  const menuRepo = manager.getRepository(Menu);

  const label = (datos.label ?? '').trim();
  if (label.length < 3 || label.length > 30) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'El label del menú debe tener entre 3 y 30 caracteres.',
    );
  }

  const descripcion = (datos.descripcion ?? '').trim();
  if (descripcion.length < 3 || descripcion.length > 255) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'La descripción del menú debe tener entre 3 y 255 caracteres.',
    );
  }

  const pathApp = (datos.pathApp ?? '').trim();
  const pathWeb = normalizarPathWeb(datos.pathWeb);
  const icono = (datos.icono ?? '').trim().toLowerCase();
  const color = (datos.color ?? '').trim();

  if (!pathApp) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'El campo pathApp es obligatorio.',
    );
  }

  if (!pathWeb) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'El campo pathWeb es obligatorio.',
    );
  }

  if (!icono) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_028_ICONO_NO_PERMITIDO',
      'El campo icono es obligatorio.',
    );
  }

  if (!color) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'El campo color es obligatorio.',
    );
  }

  // ── Unicidad (se ignoran los registros con soft-delete) ─────────────────
  const menuMismoLabel = await menuRepo.findOne({
    where: idActual ? { label, id: Not(idActual) } : { label },
  });

  if (menuMismoLabel) {
    errorMenu(
      HttpStatus.CONFLICT,
      'UI_020_MENU_PADRE_INVALIDO',
      `Ya existe un menú con el label ${label}.`,
    );
  }

  const menuMismoPathApp = await menuRepo.findOne({
    where: idActual ? { pathApp, id: Not(idActual) } : { pathApp },
  });

  if (menuMismoPathApp) {
    errorMenu(
      HttpStatus.CONFLICT,
      'UI_020_MENU_PADRE_INVALIDO',
      `Ya existe un menú con el pathApp ${pathApp}.`,
    );
  }

  const menuMismoPathWeb = await menuRepo
    .createQueryBuilder('m')
    .where('LOWER(m.pathWeb) = LOWER(:pathWeb)', { pathWeb })
    .andWhere(idActual ? 'm.id <> :idActual' : '1 = 1', { idActual })
    .getOne();

  if (menuMismoPathWeb) {
    errorMenu(
      HttpStatus.CONFLICT,
      'UI_021_MENU_PATH_DUPLICADO',
      `Ya existe un menú con el pathWeb ${pathWeb}.`,
    );
  }

  // ── Whitelist de íconos ─────────────────────────────────────────────────
  const iconoRepo = manager.getRepository(UiIconoPermitido);
  const iconoPermitido = await iconoRepo.findOne({ where: { nombre: icono } });

  if (!iconoPermitido || !iconoPermitido.activo) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_028_ICONO_NO_PERMITIDO',
      `El ícono "${icono}" no está permitido. Regístrelo en la whitelist de íconos.`,
    );
  }

  // ── Jerarquía ───────────────────────────────────────────────────────────
  const parentMenuId = datos.parentMenuId ? String(datos.parentMenuId) : null;
  const principal = datos.principal ?? (parentMenuId ? false : true);
  const orden = datos.orden ?? 0;

  if (!Number.isInteger(orden) || orden < 0) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'El orden del menú debe ser un entero mayor o igual a 0.',
    );
  }

  if (principal && parentMenuId) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'Un menú principal no puede tener parentMenuId.',
    );
  }

  if (!principal && !parentMenuId) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_020_MENU_PADRE_INVALIDO',
      'Un submenú requiere parentMenuId.',
    );
  }

  let nivelPadre = 0;

  if (parentMenuId) {
    if (idActual && parentMenuId.toLowerCase() === idActual.toLowerCase()) {
      errorMenu(
        HttpStatus.CONFLICT,
        'UI_027_CICLO_MENU',
        'Un menú no puede ser su propio padre.',
      );
    }

    const padre = await menuRepo.findOne({ where: { id: parentMenuId } });

    if (!padre || !padre.activo) {
      errorMenu(
        HttpStatus.BAD_REQUEST,
        'UI_020_MENU_PADRE_INVALIDO',
        'El menú padre indicado no existe o está inactivo.',
      );
    }

    // Ciclo: subir por la cadena de padres.
    let ancestro: Menu | null = padre;
    let saltos = 0;

    while (ancestro?.parentMenuId && saltos < 50) {
      if (
        idActual &&
        ancestro.parentMenuId.toLowerCase() === idActual.toLowerCase()
      ) {
        errorMenu(
          HttpStatus.CONFLICT,
          'UI_027_CICLO_MENU',
          'La jerarquía propuesta genera un ciclo entre menús.',
        );
      }

      ancestro = await menuRepo.findOne({
        where: { id: ancestro.parentMenuId },
      });
      saltos += 1;
    }

    nivelPadre = await profundidad(menuRepo, parentMenuId);
  }

  // Al mover un menú con descendientes, validar la altura del subárbol.
  const alturaHijos = idActual ? await altura(menuRepo, idActual) : 0;

  if (nivelPadre + 1 + alturaHijos > PROFUNDIDAD_MAXIMA_MENU) {
    errorMenu(
      HttpStatus.BAD_REQUEST,
      'UI_030_PROFUNDIDAD_EXCEDIDA',
      `La jerarquía de menús admite como máximo ${PROFUNDIDAD_MAXIMA_MENU} niveles.`,
    );
  }

  return {
    label,
    descripcion,
    pathApp,
    pathWeb,
    icono,
    color,
    principal,
    parentMenuId,
    orden,
    activo: datos.activo ?? true,
  };
}

/** Nivel del menú contando desde la raíz (raíz = 0). */
async function profundidad(
  menuRepo: Repository<Menu>,
  menuId: string,
): Promise<number> {
  let actual = await menuRepo.findOne({ where: { id: menuId } });
  let nivel = 0;
  let saltos = 0;

  while (actual?.parentMenuId && saltos < 50) {
    nivel += 1;
    actual = await menuRepo.findOne({ where: { id: actual.parentMenuId } });
    saltos += 1;
  }

  return nivel;
}

/** Altura del subárbol (hoja = 0). */
async function altura(
  menuRepo: Repository<Menu>,
  menuId: string,
): Promise<number> {
  let actuales = [menuId];
  let nivel = 0;
  let saltos = 0;

  while (actuales.length > 0 && saltos < 50) {
    const hijos = await menuRepo.find({
      where: { parentMenuId: In(actuales) },
    });

    if (hijos.length === 0) break;

    actuales = hijos.map((hijo) => hijo.id);
    nivel += 1;
    saltos += 1;
  }

  return nivel;
}
