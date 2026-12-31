/**
 * Margo costing math. Pure functions over a Book, shared by every screen.
 * Ported from the web prototype's calc(), biz(), comboCalc(), promoCalc() and orderCalc().
 */
import type { Book, Combo, Ingredient, Recipe, Settings, Status, UnitId } from './types';
import { UNITS } from './units';

/**
 * Parse loose user input ("1,200", "", null) to a finite number. Phones set to some languages type a
 * comma for decimals, so "12,5" is 12.5, while "1,200" is still one thousand two hundred.
 */
export function num(v: unknown): number {
  let s = String(v ?? '').trim();
  const comma = s.lastIndexOf(',');
  const decimalComma =
    comma >= 0 && (s.includes('.') ? s.lastIndexOf('.') < comma : s.indexOf(',') === comma && !/^-?[1-9]\d{0,2},\d{3}$/.test(s));
  s = decimalComma ? `${s.slice(0, comma).replace(/\./g, '')}.${s.slice(comma + 1)}` : s.replace(/,/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Cost of one base unit (g, ml or pc) after yield loss. Null when the pack size is zero. */
export function costPerBase(i: Ingredient): number | null {
  const u = UNITS[i.unit];
  const q = num(i.qty) * u.f;
  if (!q) return null;
  const y = i.kind === 'pack' ? 100 : clamp(num(i.yield) || 100, 1, 100);
  return num(i.price) / q / (y / 100);
}

/** Convert a quantity to the ingredient's base unit. Null when the units can't convert. */
export function toBase(qty: number, unit: UnitId, i: Ingredient): number | null {
  const u = UNITS[unit];
  const iu = UNITS[i.unit];
  if (!u || !iu) return null;
  if (u.d === iu.d) return qty * u.f;
  const gpc = num(i.gPerCup);
  if (gpc > 0 && u.d === 'v' && iu.d === 'm') return (qty * u.f * gpc) / 240;
  if (gpc > 0 && u.d === 'm' && iu.d === 'v') return (qty * u.f * 240) / gpc;
  return null;
}

/** False when one is counted and the other is weighed or poured, so no cup weight can link them. */
export function unitsFit(unit: UnitId, i: Pick<Ingredient, 'unit'>): boolean {
  return (UNITS[unit].d === 'c') === (UNITS[i.unit].d === 'c');
}

export type LineError = 'missing' | 'convert' | 'price';

export interface LineCost {
  cost: number;
  ing?: Ingredient;
  err?: LineError;
}

export function lineCost(book: Book, l: { ingId: string; qty: number; unit: UnitId }): LineCost {
  const i = book.ingredients.find((x) => x.id === l.ingId);
  if (!i) return { cost: 0, err: 'missing' };
  const b = toBase(num(l.qty), l.unit, i);
  const cpb = costPerBase(i);
  if (b == null) return { cost: 0, err: 'convert', ing: i };
  if (cpb == null) return { cost: 0, err: 'price', ing: i };
  return { cost: b * cpb, ing: i };
}

export function gasPerMin(s: Settings): number {
  return num(s.lpgHours) > 0 ? num(s.lpgPrice) / (num(s.lpgHours) * 60) : 0;
}

export function laborPerMin(s: Settings): number {
  return num(s.wageHours) > 0 ? num(s.wageDay) / (num(s.wageHours) * 60) : 0;
}

/** What new businesses start with. Nobody chose it, so it is not a real answer. */
const STARTING_UNITS = 600;

/** True when bills can be shared across what the seller sells. People who set this up before the question existed count as knowing. */
export function knowsSales(s: Settings): boolean {
  return s.salesKnown ?? (!!s.ratesChecked || num(s.monthlyUnits) !== STARTING_UNITS);
}

/** Pieces sold on a selling day, from the monthly number that is saved. */
export const perDay = (s: Pick<Settings, 'monthlyUnits' | 'openDays'>): number =>
  Math.round((num(s.monthlyUnits) / Math.max(1, num(s.openDays) || 26)) * 10) / 10;

export interface BizCosts {
  month: number;
  units: number;
  monthPc: number;
  batch: number;
  piece: number;
  /** Percent of price, capped at 90. */
  pct: number;
}

/** Business costs that are switched on, grouped by how they are charged. */
export function biz(s: Settings): BizCosts {
  const cs = (s.costs ?? []).filter((c) => c.on !== false);
  const sum = (t: string) => cs.filter((c) => c.type === t).reduce((a, c) => a + num(c.amount), 0);
  const units = Math.max(1, num(s.monthlyUnits) || 1);
  const month = sum('month');
  return { month, units, monthPc: knowsSales(s) ? month / units : 0, batch: sum('batch'), piece: sum('piece'), pct: Math.min(90, sum('pct')) };
}

/** Round a price up to the shop's rounding step. */
export function roundUp(v: number, roundTo: number): number {
  const r = num(roundTo) || 1;
  return tidy(Math.ceil(v / r - 1e-9) * r);
}

/** Drops float noise such as 2.5500000000000003. */
const tidy = (v: number) => Math.round(v * 1e6) / 1e6;

export interface ChannelResult {
  name: string;
  fee: number;
  suggested: number;
  profitAtPrice: number;
  profitAtSugg: number;
}

export interface CostPart {
  key: 'ingredients' | 'packaging' | 'gas' | 'labor' | 'other' | 'business';
  label: string;
  amount: number;
}

export interface RecipeResult {
  servings: number;
  lines: LineCost[];
  packs: LineCost[];
  ingBatch: number;
  packPc: number;
  gasBatch: number;
  laborBatch: number;
  otherBatch: number;
  bizPc: number;
  /** False when only ingredients and packaging are counted. */
  useBiz: boolean;
  /** There are monthly bills, but they are not in this full cost because sales are not known. */
  billsOut: boolean;
  /** Payment fee as a fraction, e.g. 0.02. */
  fee: number;
  feeAmt: number;
  perPc: number;
  batchTotal: number;
  suggested: number;
  price: number;
  profit: number;
  margin: number;
  markup: number;
  breakEven: number | null;
  foodCost: number;
  channels: ChannelResult[];
  parts: CostPart[];
  status: Status;
  /** Ingredients or packaging that are missing or can't be costed. The cost is too low when this is not 0. */
  errors: number;
  /** Nothing has been added yet, so there is no cost to price from. */
  empty: boolean;
}

/**
 * Share of the price to keep when only ingredients and packaging are counted. Food costs of 30 to 35% are
 * the usual target, and the rest has to pay for gas, time and bills as well as profit.
 */
export const SIMPLE_MARGIN = 65;

/** True when gas, labor, other costs and bills are part of the recipe's cost. */
export const isFull = (r: Pick<Recipe, 'useBiz'>): boolean => r.useBiz !== false;

/** New recipes start simple, unless the seller already uses the full cost for at least half of their own. */
export function startsFull(book: Book): boolean {
  const own = book.recipes.filter((r) => !r.ex);
  return own.length > 0 && own.filter(isFull).length * 2 >= own.length;
}

/** Switches between simple and full cost. The margin follows, unless the person chose their own. */
export function withFullCost(r: Recipe, full: boolean, s: Settings): Recipe {
  const [from, to] = full ? [SIMPLE_MARGIN, num(s.targetMargin)] : [num(s.targetMargin), SIMPLE_MARGIN];
  return { ...r, useBiz: full, modeVal: isFull(r) !== full && r.mode === 'margin' && num(r.modeVal) === from ? to : r.modeVal };
}

export function calcRecipe(book: Book, r: Recipe): RecipeResult {
  const s = book.settings;
  const servings = Math.max(1, num(r.servings) || 1);
  const lines = (r.lines ?? []).map((l) => (l.ingId ? lineCost(book, l) : { cost: 0 }));
  const packs = (r.packs ?? []).map((p) => {
    const i = book.ingredients.find((x) => x.id === p.ingId);
    const c = i ? costPerBase(i) : null;
    const err: LineError | undefined = !i ? 'missing' : c == null ? 'price' : undefined;
    return { cost: i && c != null ? c * num(p.qty) : 0, ing: i, err };
  });
  const ingBatch = lines.reduce((a, b) => a + b.cost, 0);
  const packPc = packs.reduce((a, b) => a + b.cost, 0);
  // A simple cost ignores these but keeps what was typed, so switching back loses nothing.
  const useBiz = isFull(r);
  const others = useBiz ? (r.others ?? []) : [];
  const gasBatch = useBiz ? num(r.gasMin) * gasPerMin(s) : 0;
  const laborBatch = useBiz ? num(r.laborMin) * laborPerMin(s) : 0;
  const otherBatch = others.reduce((a, o) => a + num(o.amount), 0);
  const B = biz(s);
  const bizPc = useBiz ? B.monthPc + B.piece + B.batch / servings : 0;
  const billsOut = useBiz && B.month > 0 && !knowsSales(s);
  const fee = useBiz ? B.pct / 100 : 0;
  const perPc = (ingBatch + gasBatch + laborBatch + otherBatch) / servings + packPc + bizPc;
  const batchTotal = perPc * servings;
  const mv = num(r.modeVal);
  const empty = !r.lines?.length && !r.packs?.length && !others.some((o) => num(o.amount) > 0);
  const rawDirect =
    empty || perPc <= 0
      ? 0
      : r.mode === 'markup'
        ? (perPc * (1 + mv / 100)) / Math.max(0.05, 1 - fee)
        : perPc / Math.max(0.05, 1 - Math.min(mv, 95) / 100 - fee);
  // On a channel with its own fee, keep the same profit per piece as selling direct.
  const priceFor = (extra: number) =>
    rawDirect > 0 ? roundUp((rawDirect * (1 - fee)) / Math.max(0.05, 1 - fee - extra), s.roundTo) : 0;
  const suggested = priceFor(0);
  const price = num(r.price);
  const feeAmt = price * fee;
  const profit = price - feeAmt - perPc;
  const margin = price > 0 ? (profit / price) * 100 : NaN;
  const markup = perPc > 0 ? (profit / perPc) * 100 : NaN;
  const breakEven = price > 0 && price - feeAmt > 0 ? Math.ceil(batchTotal / (price - feeAmt) - 1e-9) : null;
  const channels = (s.channels ?? []).map((ch) => {
    const cf = num(ch.fee) / 100;
    const sp = priceFor(cf);
    return {
      name: ch.name,
      fee: num(ch.fee),
      suggested: sp,
      profitAtPrice: price > 0 ? price - price * (fee + cf) - perPc : NaN,
      profitAtSugg: sp - sp * (fee + cf) - perPc,
    };
  });
  // Judge by the margin set on this product, the same one its suggested price aims for.
  const target = r.mode === 'margin' ? Math.min(mv, 95) : num(s.targetMargin);
  const errors = [...lines, ...packs].filter((l) => l.err).length;
  let status: Status = 'none';
  if (errors || (empty && price > 0)) status = 'incomplete';
  else if (price > 0) status = profit < 0 ? 'loss' : margin < target - 0.05 ? 'low' : 'ok';
  const foodCost = price > 0 ? (ingBatch / servings / price) * 100 : NaN;
  const parts: CostPart[] = [
    { key: 'ingredients', label: 'Ingredients', amount: ingBatch / servings },
    { key: 'packaging', label: 'Packaging', amount: packPc },
    { key: 'gas', label: 'Gas', amount: gasBatch / servings },
    { key: 'labor', label: 'Labor', amount: laborBatch / servings },
    { key: 'other', label: 'Other', amount: otherBatch / servings },
    { key: 'business', label: 'Business costs', amount: bizPc },
  ];
  return {
    servings, lines, packs, ingBatch, packPc, gasBatch, laborBatch, otherBatch, bizPc, useBiz, billsOut, fee, feeAmt,
    perPc, batchTotal, suggested, price, profit, margin, markup, breakEven, foodCost, channels, parts, status, errors, empty,
  };
}

/** Names of the recipes that use an ingredient or packaging item. */
export function usedIn(book: Book, ingId: string): string[] {
  return book.recipes
    .filter((r) => [...(r.lines ?? []), ...(r.packs ?? [])].some((l) => l.ingId === ingId))
    .map((r) => r.name || 'Untitled recipe');
}

/** What a status is called. Without gas, labor and bills, Margo can't promise a profit. */
export const statusLabel = (status: Status, simple = false): string =>
  simple && status === 'ok' ? 'Good price' : simple && status === 'low' ? 'Low price' : STATUS_LABEL[status];

const STATUS_LABEL: Record<Status, string> = {
  ok: 'Good profit',
  low: 'Low profit',
  loss: 'Losing money',
  none: 'No price yet',
  incomplete: 'Cost incomplete',
};

/** Total minutes of a recipe's timed steps, and how many of them use the stove. */
export function stepTimes(r: Pick<Recipe, 'steps'>): { all: number; stove: number } {
  const st = r.steps ?? [];
  const mins = (x: { min?: number }) => Math.max(0, num(x.min));
  return { all: st.reduce((a, x) => a + mins(x), 0), stove: st.filter((x) => x.stove).reduce((a, x) => a + mins(x), 0) };
}

/* ---------- Combos ---------- */

export interface ComboResult {
  items: { recipe: Recipe; result: RecipeResult; qty: number; cost: number; sep: number }[];
  extras: { name: string; cost: number }[];
  cost: number;
  /** What everything costs the customer when bought separately. Extras have no price of their own, so they count at cost. */
  sepItems: number;
  suggested: number;
  /** Why the suggested price was picked. */
  suggestion: 'target' | 'discount' | 'breakEven';
  price: number;
  fee: number;
  feeAmt: number;
  profit: number;
  margin: number;
  sepProfit: number;
  save: number;
  breakEvenPrice: number;
  share: { name: string; qty: number; cost: number; part: number; profit: number }[];
  /** A product in it counts only ingredients and packaging. */
  simple: boolean;
  /** Monthly bills are not in its cost, because sales are not known. */
  billsOut: boolean;
  status: Status;
}

export function comboCalc(book: Book, cb: Combo): ComboResult {
  const s = book.settings;
  const fee = biz(s).pct / 100;
  const items = (cb.items ?? []).flatMap((it) => {
    const recipe = book.recipes.find((r) => r.id === it.recipeId);
    if (!recipe) return [];
    const result = calcRecipe(book, recipe);
    const qty = Math.max(0, num(it.qty));
    return [{ recipe, result, qty, cost: result.perPc * qty, sep: (result.price || result.suggested) * qty }];
  });
  const extras = (cb.extras ?? []).map((e) => ({ name: e.name, cost: num(e.cost) }));
  const extrasCost = extras.reduce((a, x) => a + x.cost, 0);
  const cost = items.reduce((a, x) => a + x.cost, 0) + extrasCost;
  const products = items.reduce((a, x) => a + x.sep, 0);
  const sepItems = products + extrasCost;
  const simple = items.some((x) => !x.result.useBiz);
  const target = Math.min(95, simple ? Math.max(SIMPLE_MARGIN, num(s.targetMargin)) : num(s.targetMargin));
  const m = target / 100;
  const step = num(s.roundTo) || 1;
  const targetPrice = cost > 0 ? roundUp(cost / Math.max(0.05, 1 - m - fee), step) : 0;
  const beRound = cost > 0 ? roundUp(cost / Math.max(0.05, 1 - fee), step) : 0;
  let suggested = targetPrice;
  let suggestion: ComboResult['suggestion'] = 'target';
  if (products > 0 && targetPrice >= sepItems) {
    // The target margin would make the combo no cheaper than buying separately.
    const deal = tidy(Math.floor((products * 0.9 + extrasCost) / step + 1e-9) * step);
    if (deal >= beRound) {
      suggested = deal;
      suggestion = 'discount';
    } else {
      suggested = beRound;
      suggestion = 'breakEven';
    }
  }
  const price = num(cb.price);
  const feeAmt = price * fee;
  const profit = price - feeAmt - cost;
  const margin = price > 0 ? (profit / price) * 100 : NaN;
  const sepProfit =
    items.reduce((a, x) => a + ((x.result.price || x.result.suggested) * (1 - fee) - x.result.perPc) * x.qty, 0) -
    extrasCost;
  const share = items.map((x) => {
    const part = products > 0 ? price * (x.sep / products) : 0;
    return { name: x.recipe.name, qty: x.qty, cost: x.cost, part, profit: part - part * fee - x.cost };
  });
  const incomplete = items.length < (cb.items ?? []).length || items.some((x) => x.result.empty || x.result.errors > 0);
  const status: Status = incomplete
    ? 'incomplete'
    : !(price > 0) ? 'none' : profit < 0 ? 'loss' : margin < target - 0.05 ? 'low' : 'ok';
  return {
    items, extras, cost, sepItems, suggested, suggestion, price, fee, feeAmt, profit, margin, sepProfit,
    save: sepItems - price,
    breakEvenPrice: cost > 0 ? Math.ceil(cost / (1 - fee)) : 0,
    share, simple, billsOut: items.some((x) => x.result.billsOut), status,
  };
}

/* ---------- Promo tester ---------- */

export interface PromoResult {
  type: 'pct' | 'bxgy' | 'free';
  /** What the customer pays for one deal. */
  pay: number;
  /** Units handed over for one deal. */
  give: number;
  profit: number;
  /** Profit on the same units without the promo. */
  normal: number;
  /** Deepest percent off that still covers cost. */
  safe: number;
  perUnit: number;
}

export function promoCalc(r: Recipe, c: RecipeResult): PromoResult {
  const P = r.promo ?? {};
  const type = P.type ?? 'pct';
  const { fee, price, perPc: cost } = c;
  const buy = Math.max(1, num(P.buy ?? 1));
  let pay: number;
  let give: number;
  let extra = 0;
  if (type === 'pct') {
    const d = clamp(num(P.pct ?? 10), 0, 100);
    pay = price * (1 - d / 100);
    give = 1;
  } else if (type === 'bxgy') {
    pay = price * buy;
    give = buy + Math.max(0, num(P.take ?? 1));
  } else {
    extra = num(P.freeCost ?? 10);
    pay = price * buy;
    give = buy;
  }
  const profit = pay - pay * fee - cost * give - extra;
  const normal = (price - price * fee - cost) * (type === 'pct' ? 1 : buy);
  const safe = price > 0 ? Math.max(0, Math.floor((1 - cost / (price * (1 - fee))) * 100)) : 0;
  return { type, pay, give, profit, normal, safe, perUnit: profit / give };
}

/* ---------- Bulk / catering order ---------- */

export interface ShoppingItem {
  ing: Ingredient;
  /** Amount needed in base units (g, ml or pc), after yield loss. */
  need: number;
  /** Whole packs to buy. */
  packs: number;
  cost: number;
}

export interface OrderResult {
  n: number;
  batches: number;
  list: ShoppingItem[];
  shop: number;
  disc: number;
  unitPrice: number;
  total: number;
  cost: number;
  profit: number;
}

export function orderCalc(book: Book, r: Recipe, c: RecipeResult): OrderResult {
  const O = r.order ?? {};
  const n = Math.max(0, Math.ceil(num(O.qty ?? 100)));
  const batches = n ? Math.ceil(n / c.servings) : 0;
  const needs = new Map<string, { ing: Ingredient; need: number }>();
  const add = (ing: Ingredient, need: number) => {
    const cur = needs.get(ing.id) ?? { ing, need: 0 };
    cur.need += need;
    needs.set(ing.id, cur);
  };
  for (const l of r.lines ?? []) {
    const i = book.ingredients.find((x) => x.id === l.ingId);
    if (!i) continue;
    const b = toBase(num(l.qty), l.unit, i);
    if (b == null) continue;
    const y = clamp(num(i.yield) || 100, 1, 100) / 100;
    add(i, (b / y) * batches);
  }
  for (const pk of r.packs ?? []) {
    const i = book.ingredients.find((x) => x.id === pk.ingId);
    if (i) add(i, num(pk.qty) * n);
  }
  const list = [...needs.values()].map(({ ing, need }) => {
    const pb = num(ing.qty) * UNITS[ing.unit].f;
    const packs = pb > 0 ? Math.ceil(need / pb - 1e-9) : 0;
    return { ing, need, packs, cost: packs * num(ing.price) };
  });
  const shop = list.reduce((a, x) => a + x.cost, 0);
  const disc = clamp(num(O.disc ?? 0), 0, 50);
  const unitPrice = c.price * (1 - disc / 100);
  const total = unitPrice * n;
  const cost = c.perPc * n;
  return { n, batches, list, shop, disc, unitPrice, total, cost, profit: total - total * c.fee - cost };
}

export interface MonthlyTarget {
  /** Monthly business costs that are switched on. */
  month: number;
  /** Pieces a month to cover them with what each one leaves before bills, or null when nothing leaves anything. */
  piecesPerMonth: number | null;
  piecesPerDay: number | null;
  billsPerDay: number;
  openDays: number;
}

/** How many pieces cover the monthly bills, overall and per selling day. */
export function monthlyTarget(book: Book): MonthlyTarget {
  const B = biz(book.settings);
  const openDays = Math.max(1, num(book.settings.openDays) || 26);
  const priced = book.recipes.map((r) => calcRecipe(book, r))
    // What is left after ingredients alone also has to pay for gas and labor, so it can't be used here.
    .filter((c) => c.useBiz && c.price > 0 && c.status !== 'incomplete');
  const left = priced.length ? priced.reduce((a, c) => a + c.profit, 0) / priced.length + B.monthPc : NaN;
  const piecesPerMonth = B.month && left > 0 ? Math.ceil(B.month / left - 1e-9) : null;
  return {
    month: B.month,
    piecesPerMonth,
    piecesPerDay: piecesPerMonth == null ? null : Math.ceil(piecesPerMonth / openDays),
    billsPerDay: B.month / openDays,
    openDays,
  };
}
