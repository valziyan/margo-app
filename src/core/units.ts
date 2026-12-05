import type { UnitId } from './types';

export type Dimension = 'm' | 'v' | 'c';

export const UNITS: Record<UnitId, { d: Dimension; f: number; label: string }> = {
  g: { d: 'm', f: 1, label: 'g' },
  kg: { d: 'm', f: 1000, label: 'kg' },
  ml: { d: 'v', f: 1, label: 'ml' },
  L: { d: 'v', f: 1000, label: 'L' },
  tsp: { d: 'v', f: 5, label: 'tsp' },
  tbsp: { d: 'v', f: 15, label: 'tbsp' },
  cup: { d: 'v', f: 240, label: 'cup' },
  pc: { d: 'c', f: 1, label: 'pc' },
  doz: { d: 'c', f: 12, label: 'dozen' },
  tray: { d: 'c', f: 30, label: 'tray (30)' },
};

export const UNIT_ORDER: UnitId[] = ['g', 'kg', 'ml', 'L', 'tsp', 'tbsp', 'cup', 'pc', 'doz', 'tray'];

export const BASE_LABEL: Record<Dimension, string> = { m: 'g', v: 'ml', c: 'pc' };

export function isUnit(u: unknown): u is UnitId {
  return typeof u === 'string' && u in UNITS;
}
