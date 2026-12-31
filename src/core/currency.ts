/**
 * Currencies Margo supports, and the math for moving a business from one to another.
 * A business keeps one currency (settings.currency, an ISO code); each business can use a different one.
 */
import { LIMITS } from './limits';
import { num } from './costing';
import type { Book, BusinessCost, Settings } from './types';

export interface Currency {
  /** ISO 4217 code, stored in settings. */
  code: string;
  symbol: string;
  name: string;
  /** Decimals people use when they write a price. */
  dp: number;
  /** Starting step for rounding prices up. */
  roundTo: number;
  /**
   * Rough units per Philippine peso. Only for scaling the example data and spotting a mistyped
   * exchange rate. Never use it to convert someone's real prices.
   */
  roughPerPhp: number;
}

const C = (code: string, symbol: string, name: string, dp: number, roundTo: number, roughPerPhp: number): Currency => ({
  code, symbol, name, dp, roundTo, roughPerPhp,
});

export const CURRENCIES: Currency[] = [
  C('PHP', '₱', 'Philippine peso', 2, 5, 1),
  C('USD', '$', 'US dollar', 2, 0.25, 0.0172),
  C('SGD', 'S$', 'Singapore dollar', 2, 0.1, 0.0225),
  C('MYR', 'RM', 'Malaysian ringgit', 2, 0.1, 0.073),
  C('IDR', 'Rp', 'Indonesian rupiah', 0, 500, 285),
  C('THB', '฿', 'Thai baht', 2, 5, 0.56),
  C('VND', '₫', 'Vietnamese dong', 0, 1000, 450),
  C('INR', '₹', 'Indian rupee', 2, 5, 1.5),
  C('AED', 'AED', 'UAE dirham', 2, 0.5, 0.063),
  C('AUD', 'A$', 'Australian dollar', 2, 0.5, 0.026),
  C('BDT', '৳', 'Bangladeshi taka', 2, 5, 2.1),
  C('BND', 'B$', 'Brunei dollar', 2, 0.1, 0.0225),
  C('BRL', 'R$', 'Brazilian real', 2, 0.5, 0.093),
  C('CAD', 'C$', 'Canadian dollar', 2, 0.25, 0.024),
  C('CNY', 'CN¥', 'Chinese yuan', 2, 0.5, 0.123),
  C('EUR', '€', 'Euro', 2, 0.1, 0.0148),
  C('GBP', '£', 'British pound', 2, 0.1, 0.0129),
  C('GHS', 'GH₵', 'Ghanaian cedi', 2, 1, 0.19),
  C('HKD', 'HK$', 'Hong Kong dollar', 2, 1, 0.134),
  C('JPY', '¥', 'Japanese yen', 0, 10, 2.6),
  C('KES', 'KSh', 'Kenyan shilling', 2, 5, 2.2),
  C('KHR', '៛', 'Cambodian riel', 0, 100, 69),
  C('KRW', '₩', 'South Korean won', 0, 100, 24),
  C('KWD', 'KWD', 'Kuwaiti dinar', 3, 0.05, 0.0053),
  C('LAK', '₭', 'Lao kip', 0, 1000, 370),
  C('LKR', 'Rs', 'Sri Lankan rupee', 2, 10, 5.2),
  C('MMK', 'Ks', 'Myanmar kyat', 0, 100, 36),
  C('MXN', 'MX$', 'Mexican peso', 2, 1, 0.32),
  C('NGN', '₦', 'Nigerian naira', 2, 50, 26),
  C('NPR', 'NRs', 'Nepalese rupee', 2, 5, 2.4),
  C('NZD', 'NZ$', 'New Zealand dollar', 2, 0.5, 0.029),
  C('PKR', 'PRs', 'Pakistani rupee', 2, 10, 4.8),
  C('QAR', 'QAR', 'Qatari riyal', 2, 0.5, 0.0625),
  C('SAR', 'SAR', 'Saudi riyal', 2, 0.5, 0.0645),
  C('TWD', 'NT$', 'New Taiwan dollar', 0, 5, 0.53),
  C('ZAR', 'R', 'South African rand', 2, 1, 0.3),
];

/** Shown first; the rest are behind "More currencies". */
export const COMMON_CODES = ['PHP', 'USD', 'SGD', 'MYR', 'IDR', 'THB', 'VND', 'INR'];

const byCode = new Map(CURRENCIES.map((c) => [c.code, c]));

/** Finds a currency by code, or by symbol for data saved before codes were used. Falls back to pesos. */
export function currencyOf(codeOrSymbol: string): Currency {
  return byCode.get(codeOrSymbol) ?? CURRENCIES.find((c) => c.symbol === codeOrSymbol) ?? CURRENCIES[0];
}

export function searchCurrencies(query: string): Currency[] {
  const q = query.trim().toLowerCase();
  if (!q) return CURRENCIES;
  return CURRENCIES.filter((c) => `${c.code} ${c.symbol} ${c.name}`.toLowerCase().includes(q));
}

/**
 * Reads an amount of money as typed. Rupiah and dong have no cents, and people there write 15.000 for
 * fifteen thousand, so a dot before three digits is not a decimal point.
 */
export function amountOf(text: unknown, code: string): number {
  const s = String(text ?? '').trim();
  return num(currencyOf(code).dp === 0 && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s);
}

/** Rounds to a currency's smallest amount. */
export function roundMoney(n: number, code: string): number {
  const f = 10 ** currencyOf(code).dp;
  return Math.round(n * f) / f;
}

/**
 * Rounds a cost to cents, but keeps three significant digits of tiny amounts, so an ingredient priced
 * per gram never becomes free.
 */
export function roundCost(n: number, code: string): number {
  if (!n) return 0;
  const digits = Math.max(currencyOf(code).dp, 2 - Math.floor(Math.log10(Math.abs(n))));
  return Number(n.toFixed(Math.min(12, digits)));
}

/** Whole numbers for examples: two leading digits, so ₱320 becomes $5.50 and not $5.504. */
export function exampleAmount(php: number, code: string): number {
  if (currencyOf(code).code === 'PHP' || !php) return php;
  const v = php * currencyOf(code).roughPerPhp;
  const mag = 10 ** (Math.floor(Math.log10(v)) - 1);
  const rounded = roundMoney(Math.round(v / mag) * mag, code);
  return rounded || 1 / 10 ** currencyOf(code).dp;
}

/**
 * Gas, wage, bills and rounding to start with. Only the peso amounts are typical local figures.
 * Other currencies start at zero, because a wrong guess would go into every price.
 */
export function startingRates(code: string, php: Settings): Pick<Settings, 'currency' | 'roundTo' | 'lpgPrice' | 'wageDay' | 'costs'> {
  const c = currencyOf(code);
  const zero = c.code !== 'PHP';
  return {
    currency: c.code,
    roundTo: c.roundTo,
    lpgPrice: zero ? 0 : php.lpgPrice,
    wageDay: zero ? 0 : php.wageDay,
    costs: php.costs.map((x): BusinessCost => (x.type === 'pct' || !zero ? { ...x } : { ...x, amount: 0 })),
  };
}

/** How people quote a pair: "1 USD = 58 PHP", never "1 PHP = 0.017 USD". */
export function quotePair(from: string, to: string): { base: string; quote: string; rough: number } {
  const perFrom = currencyOf(to).roughPerPhp / currencyOf(from).roughPerPhp;
  return perFrom >= 1
    ? { base: currencyOf(from).code, quote: currencyOf(to).code, rough: perFrom }
    : { base: currencyOf(to).code, quote: currencyOf(from).code, rough: 1 / perFrom };
}

/** Turns a quoted rate into the number to multiply amounts by. */
export function multiplier(from: string, to: string, quoted: number): number {
  return quotePair(from, to).base === currencyOf(from).code ? quoted : 1 / quoted;
}

/** True when a typed rate is so far off that it is probably upside down or missing a digit. */
export function rateLooksWrong(from: string, to: string, quoted: number): boolean {
  const { rough } = quotePair(from, to);
  return quoted > 0 && (quoted > rough * 3 || quoted < rough / 3);
}

/** True when a price is more than the database takes, for example after converting at a mistyped rate. */
export function hasTooBig(book: Book): boolean {
  return [...book.ingredients, ...book.recipes, ...book.combos].some((x) => x.price > LIMITS.amount);
}

/** Moves every amount of money in a business to another currency. Quantities and percents stay. */
export function convertBook(book: Book, to: string, times: number): Book {
  const code = currencyOf(to).code;
  const m = (n: number | undefined) => roundCost((Number(n) || 0) * times, code);
  /** What a customer pays has to be a real amount of cash. */
  const sell = (n: number | undefined) => roundMoney((Number(n) || 0) * times, code);
  const s = book.settings;
  return {
    settings: {
      ...s,
      currency: code,
      roundTo: currencyOf(code).roundTo,
      lpgPrice: m(s.lpgPrice),
      wageDay: m(s.wageDay),
      costs: s.costs.map((c) => (c.type === 'pct' ? c : { ...c, amount: m(c.amount) })),
    },
    ingredients: book.ingredients.map((i) => ({
      ...i, price: m(i.price), ...(i.history ? { history: i.history.map((h) => ({ ...h, price: m(h.price) })) } : {}),
    })),
    recipes: book.recipes.map((r) => ({
      ...r,
      price: sell(r.price),
      others: (r.others ?? []).map((o) => ({ ...o, amount: m(o.amount) })),
      ...(r.goal != null ? { goal: m(r.goal) } : {}),
      ...(r.promo?.freeCost != null ? { promo: { ...r.promo, freeCost: m(r.promo.freeCost) } } : {}),
    })),
    combos: book.combos.map((c) => ({ ...c, price: sell(c.price), extras: c.extras.map((e) => ({ ...e, cost: m(e.cost) })) })),
  };
}
