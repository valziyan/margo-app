/** Promises the pricing makes for any shop, checked on many made-up ones instead of a few examples. */
import { describe, expect, it } from 'vitest';

import { calcRecipe, comboCalc } from './costing';
import { convertBook, CURRENCIES } from './currency';
import { DEFAULT_SETTINGS } from './seed';
import type { Book, Combo, Recipe, UnitId } from './types';

/** Repeatable random numbers, so a failure shows the same shop every time. */
function random(seed: number) {
  let s = seed + 1;
  const next = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
  const between = (lo: number, hi: number, dp = 0) => Number((lo + next() * (hi - lo)).toFixed(dp));
  return { between, pick: <V>(list: readonly V[]) => list[between(0, list.length - 1)] };
}

function shop(seed: number): Book {
  const { between, pick } = random(seed);
  const ingredients = [0, 1, 2].map((i) => ({
    id: `i${i}`, name: `Item ${i}`, kind: 'ing' as const, price: between(1, 900, 2), qty: between(1, 25), unit: pick(['g', 'kg', 'ml', 'L', 'pc'] as UnitId[]), yield: between(40, 100),
  }));
  const recipe = (id: string): Recipe => ({
    id, name: id, servings: between(1, 60), unitName: 'piece', packs: [], mode: 'margin', modeVal: between(5, 80), price: 0,
    lines: ingredients.map((i) => ({ ingId: i.id, qty: between(1, 40, 1), unit: i.unit })),
    gasMin: between(0, 180), laborMin: between(0, 300), others: [{ name: 'Fare', amount: between(0, 200) }],
  });
  return {
    settings: { ...DEFAULT_SETTINGS, roundTo: pick([0.05, 0.25, 1, 5, 100]), targetMargin: between(5, 80), channels: [{ id: 'a', name: 'App', fee: between(0, 30) }] },
    ingredients, recipes: [recipe('a'), recipe('b')], combos: [],
  };
}
const SHOPS = Array.from({ length: 500 }, (_, i) => i);
const whole = (n: number) => Math.abs(n - Math.round(n)) < 1e-6;

describe('for any shop', () => {
  it('the suggested price reaches the margin that was asked for, and ends on the rounding step', () => {
    for (const n of SHOPS) {
      const book = shop(n);
      for (const r of book.recipes) {
        const { suggested } = calcRecipe(book, r);
        const c = calcRecipe(book, { ...r, price: suggested });
        expect(c.margin, `shop ${n}`).toBeGreaterThanOrEqual(r.modeVal - 0.001);
        expect(c.status, `shop ${n}`).toBe('ok');
        expect(whole(suggested / book.settings.roundTo), `shop ${n}: ${suggested}`).toBe(true);
      }
    }
  });

  it('the parts of the cost add up to the cost', () => {
    for (const n of SHOPS) {
      const book = shop(n);
      const c = calcRecipe(book, book.recipes[0]);
      expect(c.parts.reduce((a, p) => a + p.amount, 0), `shop ${n}`).toBeCloseTo(c.perPc, 6);
    }
  });

  it('a place with a fee never earns less for each piece than selling direct', () => {
    for (const n of SHOPS) {
      const book = shop(n);
      const c = calcRecipe(book, book.recipes[0]);
      const direct = calcRecipe({ ...book, settings: { ...book.settings, roundTo: 0.000001 } }, book.recipes[0]);
      const profit = direct.suggested * (1 - direct.fee) - direct.perPc;
      expect(c.channels[0].profitAtSugg, `shop ${n}`).toBeGreaterThanOrEqual(profit - 0.001);
    }
  });

  it('selling the break-even number covers the batch, and one fewer does not', () => {
    for (const n of SHOPS) {
      const book = shop(n);
      const c = calcRecipe(book, { ...book.recipes[0], price: calcRecipe(book, book.recipes[0]).suggested });
      const each = c.price - c.feeAmt;
      expect(c.breakEven! * each, `shop ${n}`).toBeGreaterThanOrEqual(c.batchTotal - 0.001);
      expect((c.breakEven! - 1) * each, `shop ${n}`).toBeLessThan(c.batchTotal + 0.001);
    }
  });

  it('a suggested combo price never loses money', () => {
    for (const n of SHOPS) {
      const book = shop(n);
      const combo: Combo = { id: 'c', name: 'Set', price: 0, extras: [{ name: 'Water', cost: 12 }], items: [{ recipeId: 'a', qty: 2 }, { recipeId: 'b', qty: 1 }] };
      const { suggested } = comboCalc(book, combo);
      expect(comboCalc(book, { ...combo, price: suggested }).profit, `shop ${n}`).toBeGreaterThanOrEqual(-0.001);
    }
  });

  it('changing currency keeps every cost in proportion', () => {
    for (const n of SHOPS.slice(0, 200)) {
      const book = shop(n);
      const to = CURRENCIES[n % CURRENCIES.length];
      const after = convertBook(book, to.code, to.roughPerPhp);
      const [was, now] = [calcRecipe(book, book.recipes[0]).perPc, calcRecipe(after, after.recipes[0]).perPc];
      // Amounts are rounded to what the currency can show, so allow one percent.
      if (was * to.roughPerPhp > 5) expect(now / (was * to.roughPerPhp), `shop ${n} to ${to.code}`).toBeCloseTo(1, 1);
    }
  });
});
