import { describe, expect, it } from 'vitest';

import { knowsSales, calcRecipe, comboCalc, unitsFit, costPerBase, monthlyTarget, num, orderCalc, promoCalc, roundUp, SIMPLE_MARGIN, startsFull, stepTimes, toBase, usedIn, withFullCost } from './costing';
import { exampleBook } from './seed';
import type { Book, Recipe } from './types';

// Expected numbers come from the web prototype's calc() on the same example data.
const book = () => {
  const b = exampleBook(0);
  b.settings.salesKnown = true;
  return b;
};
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

  it('counts only ingredients and packaging in a simple cost', () => {
    const b = book();
    b.settings.costs.find((x) => x.type === 'pct')!.on = true;
    const c = calcRecipe(b, { ...rec(b, 'siomai'), useBiz: false });
    expect(c.perPc).toBeCloseTo(c.ingBatch / 10 + c.packPc, 9);
    expect([c.gasBatch, c.laborBatch, c.otherBatch, c.bizPc, c.fee]).toEqual([0, 0, 0, 0, 0]);
  });

  it('moves the margin with the kind of cost, but keeps one the person chose', () => {
    const b = book();
    const simple = withFullCost(rec(b, 'siomai'), false, b.settings);
    expect(simple).toMatchObject({ useBiz: false, modeVal: SIMPLE_MARGIN, gasMin: 40 });
    expect(withFullCost(simple, true, b.settings)).toMatchObject({ useBiz: true, modeVal: 50 });
    expect(withFullCost({ ...simple, modeVal: 70 }, true, b.settings).modeVal).toBe(70);
  });

  it('starts new recipes simple until most of the seller\'s own use the full cost', () => {
    const b = book();
    expect(startsFull(b)).toBe(false);
    const own = { ...rec(b, 'flan'), ex: false };
    const simple = { ...own, useBiz: false };
    expect(startsFull({ ...b, recipes: [own, simple] })).toBe(true);
    expect(startsFull({ ...b, recipes: [own, simple, simple] })).toBe(false);
  });

  it('flags a loss and has no break-even without a price', () => {
    const b = book();
    expect(calcRecipe(b, { ...rec(b, 'siomai'), price: 50 }).status).toBe('loss');
    const none = calcRecipe(b, { ...rec(b, 'siomai'), price: 0 });
    expect(none.status).toBe('none');
    expect(none.breakEven).toBeNull();
  });
});

describe('typed numbers', () => {
  it('reads commas as thousands or as a decimal point', () => {
    expect(num('1,200')).toBe(1200);
    expect(num('1,200.50')).toBe(1200.5);
    expect(num('12,5')).toBe(12.5);
    expect(num('0,125')).toBe(0.125);
    expect(num('1.200,50')).toBe(1200.5);
    expect(num('')).toBe(0);
  });
});

describe('incomplete costs', () => {
  it('names the recipes that use an item', () => {
    expect(usedIn(book(), 'egg')).toEqual(['Pork Siomai (10 pcs/pack)', 'Leche Flan']);
    expect(usedIn(book(), 'clam')).toEqual(['Pork Siomai (10 pcs/pack)']);
  });

  it('never calls a product profitable when an ingredient was deleted', () => {
    const b = book();
    b.ingredients = b.ingredients.filter((i) => i.id !== 'pork');
    const c = calcRecipe(b, rec(b, 'siomai'));
    expect(c.status).toBe('incomplete');
    expect(c.errors).toBe(1);
    expect(monthlyTarget({ ...b, recipes: [rec(b, 'siomai')] }).piecesPerDay).toBeNull();
  });

  it('counts missing packaging and units that do not convert', () => {
    const b = book();
    b.ingredients = b.ingredients.filter((i) => i.id !== 'clam');
    expect(calcRecipe(b, rec(b, 'siomai')).status).toBe('incomplete');
    const r = { ...rec(book(), 'siomai'), lines: [{ ingId: 'pork', qty: 1, unit: 'cup' as const }] };
    expect(calcRecipe(book(), r).status).toBe('incomplete');
  });

  it('suggests no price for a recipe with nothing in it', () => {
    const b = book();
    const r = { ...rec(b, 'siomai'), lines: [], packs: [], others: [], price: 0 };
    const c = calcRecipe(b, r);
    expect(c.empty).toBe(true);
    expect(c.suggested).toBe(0);
    expect(c.status).toBe('none');
    expect(calcRecipe(b, { ...r, price: 100 }).status).toBe('incomplete');
  });

  it('marks a combo incomplete when a product is gone or incomplete', () => {
    const b = book();
    b.recipes = b.recipes.filter((r) => r.id !== 'flan');
    expect(comboCalc(b, b.combos[0]).status).toBe('incomplete');
  });
});

describe('small currencies and own targets', () => {
  it('rounds to cents without float noise', () => {
    expect(roundUp(2.51, 0.05)).toBe(2.55);
    expect(roundUp(0.3, 0.1)).toBe(0.3);
  });

  it('judges a product by the margin set on it, so the suggested price is always good', () => {
    const b = book();
    b.settings.targetMargin = 60;
    const r = rec(b, 'siomai');
    expect(calcRecipe(b, { ...r, price: calcRecipe(b, r).suggested }).status).toBe('ok');
  });
});

describe('comboCalc', () => {
  it('costs the merienda set as the prototype does', () => {
    const b = book();
    const k = comboCalc(b, b.combos[0]);
    expect(k.cost).toBeCloseTo(194.6437091503268, 9);
    // ₱270 for the two products, and the drink at the ₱18 it costs. The prototype left the drink out.
    expect(k.sepItems).toBe(288);
    expect(k.suggested).toBe(260);
    expect(k.suggestion).toBe('discount');
    expect(k.breakEvenPrice).toBe(195);
    expect(k.status).toBe('low');
    expect(k.share.map((x) => x.part)).toEqual([
      expect.closeTo(138.88888888888889, 9),
      expect.closeTo(111.1111111111111, 9),
    ]);
  });

  it('keeps the simple share when a product counts only ingredients', () => {
    const b = book();
    b.recipes = b.recipes.map((r) => ({ ...withFullCost(r, false, b.settings), price: 0 }));
    const k = comboCalc(b, b.combos[0]);
    expect(k.simple).toBe(true);
    expect(k.suggested).toBeLessThan(k.sepItems);
    expect(k.suggested).toBeGreaterThan(k.cost * 2);
  });

  it('never suggests more than buying separately', () => {
    const b = book();
    const k = comboCalc(b, b.combos[0]);
    expect(k.suggested).toBeLessThanOrEqual(k.sepItems);
  });
});

describe('combo extras', () => {
  const withWater = (cost: number) => {
    const b = book();
    return { b, k: comboCalc(b, { id: 'x', name: '', items: [{ recipeId: 'siomai', qty: 1 }], extras: [{ name: 'Water', cost }], price: 0 }) };
  };
  it('never prices a product with an extra below the extra it comes with', () => {
    const { k } = withWater(20);
    // 10% off the ₱150 siomai, then the water at what it cost.
    expect(k.suggestion).toBe('discount');
    expect(k.sepItems).toBe(170);
    expect(k.suggested).toBe(155);
  });
  it('counts the extra in what the customer saves', () => {
    const { b } = withWater(20);
    const k = comboCalc(b, { id: 'x', name: '', items: [{ recipeId: 'siomai', qty: 1 }], extras: [{ name: 'Water', cost: 20 }], price: 160 });
    expect(k.save).toBe(10);
  });
});

describe('unit changes', () => {
  it('tells a count apart from a missing cup weight', () => {
    const b = book();
    const pork = b.ingredients.find((i) => i.id === 'pork')!;
    expect(unitsFit('g', { ...pork, unit: 'pc' })).toBe(false);
    expect(unitsFit('cup', pork)).toBe(true);
  });
});

describe('sales the seller does not know yet', () => {
  const unknown = () => {
    const b = book();
    b.settings.salesKnown = false;
    return b;
  };
  it('leaves monthly bills out of the cost, and says so', () => {
    const known = calcRecipe(book(), rec(book(), 'siomai'));
    const c = calcRecipe(unknown(), rec(book(), 'siomai'));
    expect(known.perPc - c.perPc).toBeCloseTo(2300 / 600, 9);
    expect([known.billsOut, c.billsOut]).toEqual([false, true]);
    expect(comboCalc(unknown(), book().combos[0]).billsOut).toBe(true);
  });
  it('has nothing to leave out when there are no monthly bills', () => {
    const b = unknown();
    b.settings.costs = [];
    expect(calcRecipe(b, rec(b, 'siomai')).billsOut).toBe(false);
  });
  it('gives the same daily target either way', () => {
    expect(monthlyTarget(unknown()).piecesPerDay).toBe(monthlyTarget(book()).piecesPerDay);
  });
  it('still gives a target when the share of bills makes every product a loss', () => {
    const b = book();
    b.settings.monthlyUnits = 10;
    expect(monthlyTarget(b).piecesPerDay).toBe(monthlyTarget(book()).piecesPerDay);
  });
  it('keeps the numbers of people who set them before this question existed', () => {
    const s = { ...book().settings, salesKnown: undefined };
    expect(knowsSales(s)).toBe(false);
    expect(knowsSales({ ...s, ratesChecked: true })).toBe(true);
    expect(knowsSales({ ...s, monthlyUnits: 900 })).toBe(true);
    expect(knowsSales({ ...s, ratesChecked: true, salesKnown: false })).toBe(false);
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

describe('monthlyTarget with simple costs', () => {
  it('gives no daily target from recipes that leave out gas and labor', () => {
    const b = book();
    b.recipes = b.recipes.map((r) => ({ ...r, useBiz: false }));
    expect(monthlyTarget(b).piecesPerDay).toBeNull();
  });
});

describe('stepTimes', () => {
  it('adds up timed steps and stove steps, ignoring untimed ones', () => {
    const b = book();
    const r = { ...rec(b, 'flan'), steps: [{ text: 'Mix', min: 10 }, { text: 'Steam', min: 45, stove: true }, { text: 'Chill' }] };
    expect(stepTimes(r)).toEqual({ all: 55, stove: 45 });
  });
});
