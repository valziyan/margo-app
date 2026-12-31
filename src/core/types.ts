/** Shared data types for Margo. Plain data, no Firebase or React imports. */

export type UnitId = 'g' | 'kg' | 'ml' | 'L' | 'tsp' | 'tbsp' | 'cup' | 'pc' | 'doz' | 'tray';

export type CostType = 'month' | 'batch' | 'piece' | 'pct';

export interface BusinessCost {
  id: string;
  name: string;
  amount: number;
  type: CostType;
  on: boolean;
}

export interface SalesChannel {
  id: string;
  name: string;
  /** Percent of the price the channel takes, e.g. 30 for a delivery app. */
  fee: number;
}

export interface Settings {
  shop: string;
  category: string;
  /** ISO code, e.g. PHP. See currency.ts. */
  currency: string;
  /** Target profit margin in percent. */
  targetMargin: number;
  /** Prices round up to this step, e.g. 5. */
  roundTo: number;
  lpgPrice: number;
  lpgHours: number;
  wageDay: number;
  wageHours: number;
  /** Pieces sold per month, used to spread monthly costs. */
  monthlyUnits: number;
  openDays: number;
  /** False when the seller has no idea of their sales yet, so bills stay out of each cost. Missing until asked. */
  salesKnown?: boolean;
  costs: BusinessCost[];
  channels: SalesChannel[];
  /** False until the person has looked at the gas, wage and bill amounts they started with. */
  ratesChecked?: boolean;
}

export interface PricePoint {
  price: number;
  date: number;
}

export interface Ingredient {
  id: string;
  name: string;
  /** 'ing' is food, 'pack' is packaging (no yield loss). */
  kind: 'ing' | 'pack';
  /** Price paid for one pack of `qty` `unit`. */
  price: number;
  qty: number;
  unit: UnitId;
  /** Usable percent after trimming or peeling, 1 to 100. */
  yield: number;
  /** Grams per cup, lets weight and volume convert for this item. */
  gPerCup?: number | null;
  history?: PricePoint[];
  ex?: boolean;
}

export interface RecipeLine {
  ingId: string;
  qty: number;
  unit: UnitId;
}

export interface PackLine {
  ingId: string;
  /** Pieces of packaging per sold unit. */
  qty: number;
}

export interface OtherCost {
  name: string;
  amount: number;
}

export interface RecipeStep {
  text: string;
  /** Optional minutes this step takes. */
  min?: number;
  /** True when the step uses gas (counts toward cooking minutes). */
  stove?: boolean;
}

export interface Promo {
  type?: 'pct' | 'bxgy' | 'free';
  pct?: number;
  buy?: number;
  take?: number;
  freeCost?: number;
  freeName?: string;
}

export interface BulkOrder {
  qty?: number;
  disc?: number;
  name?: string;
}

export interface Recipe {
  id: string;
  name: string;
  /** Sold units one batch makes. */
  servings: number;
  unitName: string;
  lines: RecipeLine[];
  packs: PackLine[];
  gasMin: number;
  laborMin: number;
  others: OtherCost[];
  mode: 'margin' | 'markup';
  modeVal: number;
  price: number;
  /**
   * True for the full cost: gas, labor, other costs and bills on top of ingredients and packaging.
   * False for the simple cost, ingredients and packaging only. Missing means true, as in older recipes.
   */
  useBiz?: boolean;
  simQty?: number;
  goal?: number;
  /** Cooking guide, in order. */
  steps?: RecipeStep[];
  promo?: Promo;
  order?: BulkOrder;
  ex?: boolean;
}

export interface ComboItem {
  recipeId: string;
  qty: number;
}

export interface Combo {
  id: string;
  name: string;
  items: ComboItem[];
  extras: { name: string; cost: number }[];
  price: number;
  ex?: boolean;
}

/** Everything the costing math needs. */
export interface Book {
  settings: Settings;
  ingredients: Ingredient[];
  recipes: Recipe[];
  combos: Combo[];
}

/** App colors, chosen per person. Light is the default; 'system' follows the phone. */
export type ThemeChoice = 'light' | 'dark' | 'system';

/** One business the person runs. Each has its own settings and lists. */
export interface BusinessInfo {
  id: string;
  name: string;
  onboarded: boolean;
}

export type Status = 'ok' | 'low' | 'loss' | 'none' | 'incomplete';
