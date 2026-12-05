import { describe, expect, it } from 'vitest';

import { calcRecipe, comboCalc, costPerBase, monthlyTarget, orderCalc, promoCalc, roundUp, stepTimes, toBase } from './costing';
import { exampleBook } from './seed';
import type { Book, Recipe } from './types';

// Expected numbers come from the web prototype's calc() on the same example data.
const book = () => exampleBook(0);
const rec = (b: Book, id: string) => b.recipes.find((r) => r.id === id) as Recipe;

describe('units and yield', () => {
  it('applies yield to cost per gram', () => {
    const b = book();
    const jicama = b.ingredients.find((i) => i.id === 'singkamas')!;
    expect(costPerBase(jicama)).toBeCloseTo(60 / 1000 / 0.85, 10);
  });

  it('converts cups to grams only when grams per cup is set', () => {
    const b = book();
    const sugar = b.ingredients.find((i) => i.id === 'sugar')!;
    expect(toBase(1, 'cup', sugar)).toBe(200);
    expect(toBase(1, 'cup', { ...sugar, gPerCup: null })).toBeNull();
  });

  it('rounds prices up to the step', () => {
    expect(roundUp(151, 5)).toBe(155);
    expect(roundUp(150, 5)).toBe(150);
    expect(roundUp(12.01, 0)).toBe(13);
  });
});

describe('calcRecipe', () => {
  it('matches the prototype for siomai', () => {
    const b = book();
    const c = calcRecipe(b, rec(b, 'siomai'));
    expect(c.ingBatch).toBeCloseTo(496.937091503268, 9);
    expect(c.packPc).toBeCloseTo(4.45, 9);
    expect(c.gasBatch).toBeCloseTo(38.333333333333336, 9);
    expect(c.laborBatch).toBeCloseTo(150, 9);
    expect(c.bizPc).toBeCloseTo(3.8333333333333335, 9);
    expect(c.perPc).toBeCloseTo(77.81037581699347, 9);
    expect(c.suggested).toBe(160);
    expect(c.margin).toBeCloseTo(48.12641612200435, 9);
    expect(c.breakEven).toBe(6);
    expect(c.status).toBe('low');
    expect(c.channels.map((x) => x.suggested)).toEqual([160, 225]);
  });

  it('matches the prototype for leche flan', () => {
    const b = book();
    const c = calcRecipe(b, rec(b, 'flan'));
    expect(c.perPc).toBeCloseTo(98.83333333333333, 9);
    expect(c.suggested).toBe(200);
    expect(c.breakEven).toBe(4);
    expect(c.foodCost).toBeCloseTo(45.798611111111114, 9);
    expect(c.channels.map((x) => x.suggested)).toEqual([200, 285]);
  });

  it('keeps at least the direct profit per piece on a channel with a fee', () => {
    const b = book();
    const c = calcRecipe(b, rec(b, 'siomai'));
    // At a 50% margin the unrounded direct price earns exactly the cost per piece.
    const app = c.channels[1];
    expect(app.profitAtSugg).toBeGreaterThanOrEqual(c.perPc - 1e-9);
  });

  it('adds a percent fee to the price when switched on', () => {
    const b = book();
    b.settings.costs.find((x) => x.type === 'pct')!.on = true;
    const c = calcRecipe(b, rec(b, 'siomai'));
    expect(c.fee).toBeCloseTo(0.02, 10);
    expect(c.feeAmt).toBeCloseTo(3, 10);
  });

  it('skips business costs when the recipe opts out', () => {
    const b = book();
    const r = { ...rec(b, 'siomai'), useBiz: false };
    expect(calcRecipe(b, r).bizPc).toBe(0);
  });

  it('flags a loss and has no break-even without a price', () => {
    const b = book();
    expect(calcRecipe(b, { ...rec(b, 'siomai'), price: 50 }).status).toBe('loss');
    const none = calcRecipe(b, { ...rec(b, 'siomai'), price: 0 });
    expect(none.status).toBe('none');
    expect(none.breakEven).toBeNull();
  });
});

describe('comboCalc', () => {
  it('matches the prototype for the merienda set', () => {
    const b = book();
    const k = comboCalc(b, b.combos[0]);
    expect(k.cost).toBeCloseTo(194.6437091503268, 9);
    expect(k.sepItems).toBe(270);
    expect(k.suggested).toBe(240);
    expect(k.suggestion).toBe('discount');
    expect(k.breakEvenPrice).toBe(195);
    expect(k.status).toBe('low');
    expect(k.share.map((x) => x.part)).toEqual([
      expect.closeTo(138.88888888888889, 9),
      expect.closeTo(111.1111111111111, 9),
    ]);
  });

  it('never suggests more than buying separately', () => {
    const b = book();
    const k = comboCalc(b, b.combos[0]);
    expect(k.suggested).toBeLessThanOrEqual(k.sepItems);
  });
});

describe('promo and bulk order', () => {
  it('prices a 20% off promo', () => {
    const b = book();
    const r = { ...rec(b, 'siomai'), promo: { type: 'pct' as const, pct: 20 } };
    const p = promoCalc(r, calcRecipe(b, r));
    expect(p.pay).toBe(120);
    expect(p.profit).toBeCloseTo(42.18962418300653, 9);
    expect(p.safe).toBe(48);
  });

  it('builds a shopping list in whole packs', () => {
    const b = book();
    const r = { ...rec(b, 'siomai'), order: { qty: 100, disc: 10 } };
    const o = orderCalc(b, r, calcRecipe(b, r));
    expect(o.batches).toBe(10);
    expect(o.shop).toBe(5750);
    expect(o.total).toBe(13500);
    expect(o.profit).toBeCloseTo(5718.962418300653, 9);
    expect(o.list.map((x) => [x.ing.id, x.packs])).toEqual([
      ['pork', 10], ['singkamas', 3], ['carrot', 2], ['onion', 2], ['egg', 1],
      ['soy', 1], ['wrapper', 20], ['clam', 1], ['saucecup', 1],
    ]);
  });
});

describe('monthlyTarget', () => {
  it('spreads the monthly bills over selling days', () => {
    const t = monthlyTarget(book());
    expect(t.month).toBe(2300);
    expect(t.piecesPerMonth).toBe(46);
    expect(t.piecesPerDay).toBe(2);
  });
});

describe('stepTimes', () => {
  it('adds up timed steps and stove steps, ignoring untimed ones', () => {
    const b = book();
    const r = { ...rec(b, 'flan'), steps: [{ text: 'Mix', min: 10 }, { text: 'Steam', min: 45, stove: true }, { text: 'Chill' }] };
    expect(stepTimes(r)).toEqual({ all: 55, stove: 45 });
  });
});
