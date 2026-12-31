import { describe, expect, it } from 'vitest';

import { money, price } from '../lib/format';
import { calcRecipe } from './costing';
import { amountOf, CURRENCIES, convertBook, currencyOf, exampleAmount, multiplier, quotePair, rateLooksWrong, searchCurrencies, startingRates } from './currency';
import { DEFAULT_SETTINGS, exampleBook } from './seed';

describe('currency list', () => {
  it('has unique codes and symbols', () => {
    expect(new Set(CURRENCIES.map((c) => c.code)).size).toBe(CURRENCIES.length);
    expect(new Set(CURRENCIES.map((c) => c.symbol)).size).toBe(CURRENCIES.length);
  });

  it('finds by code, old symbol, or falls back to pesos', () => {
    expect(currencyOf('SGD').symbol).toBe('S$');
    expect(currencyOf('₱').code).toBe('PHP');
    expect(currencyOf('??').code).toBe('PHP');
  });

  it('searches names and codes', () => {
    expect(searchCurrencies('ringgit').map((c) => c.code)).toEqual(['MYR']);
    expect(searchCurrencies('usd').map((c) => c.code)).toEqual(['USD']);
  });
});

describe('showing money', () => {
  it('keeps the cents of a price and hides empty ones', () => {
    expect(price(2.5, 'USD')).toBe('$2.50');
    expect(price(3, 'USD')).toBe('$3');
    expect(price(150, 'PHP')).toBe('₱150');
  });

  it('uses each currency’s own decimals', () => {
    expect(money(77.81, 'PHP')).toBe('₱77.81');
    expect(money(15000, 'IDR')).toBe('Rp15,000');
    expect(money(1.25, 'KWD')).toBe('KWD 1.250');
  });
});

describe('starting amounts', () => {
  it('does not carry peso gas, wage or rent into another currency', () => {
    const r = startingRates('USD', DEFAULT_SETTINGS);
    expect([r.lpgPrice, r.wageDay, r.roundTo]).toEqual([0, 0, 0.25]);
    expect(r.costs.filter((c) => c.type !== 'pct').every((c) => c.amount === 0)).toBe(true);
    expect(r.costs.find((c) => c.type === 'pct')!.amount).toBe(2);
  });

  it('keeps the typical peso amounts', () => {
    expect(startingRates('PHP', DEFAULT_SETTINGS).lpgPrice).toBe(1150);
  });

  it('scales the examples to the currency', () => {
    expect(exampleAmount(320, 'PHP')).toBe(320);
    expect(exampleAmount(320, 'USD')).toBe(5.5);
    expect(exampleAmount(320, 'VND')).toBe(140000);
  });
});

describe('changing currency', () => {
  it('asks for the rate the way people quote it', () => {
    expect(quotePair('PHP', 'USD')).toMatchObject({ base: 'USD', quote: 'PHP' });
    expect(quotePair('USD', 'PHP')).toMatchObject({ base: 'USD', quote: 'PHP' });
    expect(multiplier('PHP', 'USD', 50)).toBeCloseTo(0.02, 10);
    expect(multiplier('USD', 'PHP', 50)).toBe(50);
  });

  it('spots an upside-down rate', () => {
    expect(rateLooksWrong('PHP', 'USD', 58)).toBe(false);
    expect(rateLooksWrong('PHP', 'USD', 0.017)).toBe(true);
  });

  it('keeps the cost of an ingredient priced per gram', () => {
    const b = exampleBook(0);
    b.ingredients[0] = { ...b.ingredients[0], price: 0.2, qty: 1, unit: 'g', history: [{ price: 0.2, date: 0 }] };
    const d = convertBook(b, 'USD', 1 / 58);
    expect(d.ingredients[0].price).toBeCloseTo(0.2 / 58, 5);
    expect(d.ingredients[0].history![0].price).toBeGreaterThan(0);
    expect(money(d.ingredients[0].price, 'USD')).toBe('$0.00345');
  });

  it('converts every amount but not quantities or percents', () => {
    const b = exampleBook(0);
    const d = convertBook(b, 'USD', 1 / 50);
    expect(d.settings).toMatchObject({ currency: 'USD', roundTo: 0.25, lpgPrice: 23, wageDay: 12, targetMargin: 50, lpgHours: 20 });
    expect(d.settings.costs.map((c) => c.amount)).toEqual([30, 10, 6, 2]);
    expect(d.ingredients[0]).toMatchObject({ price: 6.4, qty: 1, history: [{ price: 6.4, date: 0 }] });
    expect(d.recipes[0]).toMatchObject({ price: 3, servings: 10, gasMin: 40 });
    expect(d.combos[0]).toMatchObject({ price: 5, extras: [{ cost: 0.36 }] });
    // The same recipe earns about the same margin in either currency.
    expect(calcRecipe(d, d.recipes[0]).margin).toBeCloseTo(calcRecipe(b, b.recipes[0]).margin, 0);
  });
});

describe('typed amounts', () => {
  it('reads dots as thousands in money that has no cents', () => {
    expect(amountOf('15.000', 'IDR')).toBe(15000);
    expect(amountOf('1.250.000', 'VND')).toBe(1250000);
    expect(amountOf('15,000', 'IDR')).toBe(15000);
    expect(amountOf('15000', 'IDR')).toBe(15000);
    expect(amountOf('12.5', 'IDR')).toBe(12.5);
    expect(amountOf('0.500', 'IDR')).toBe(0.5);
  });
  it('keeps the decimal point where money has cents', () => {
    expect(amountOf('1.500', 'KWD')).toBe(1.5);
    expect(amountOf('15.000', 'PHP')).toBe(15);
  });
});
