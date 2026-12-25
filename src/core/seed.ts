import { exampleAmount, startingRates } from './currency';
import type { Book, Ingredient, Settings, UnitId } from './types';

export const DEFAULT_SETTINGS: Settings = {
  shop: '',
  category: '',
  currency: 'PHP',
  targetMargin: 50,
  roundTo: 5,
  lpgPrice: 1150,
  lpgHours: 20,
  wageDay: 600,
  wageHours: 8,
  monthlyUnits: 600,
  openDays: 26,
  costs: [
    { id: 'c1', name: 'Stall or space rent', amount: 1500, type: 'month', on: true },
    { id: 'c2', name: 'Internet and phone load', amount: 500, type: 'month', on: true },
    { id: 'c3', name: 'Equipment wear (freezer, steamer)', amount: 300, type: 'month', on: true },
    { id: 'c4', name: 'Card or e-wallet payment fee', amount: 2, type: 'pct', on: false },
  ],
  channels: [
    { id: 'ch1', name: 'Direct (walk-in, chat orders)', fee: 0 },
    { id: 'ch2', name: 'Delivery app', fee: 30 },
  ],
};

/** Example data shown to new users, same as the web prototype. Prices are scaled for other currencies. */
export function exampleBook(now = Date.now(), currency = 'PHP'): Book {
  const a = (php: number) => exampleAmount(php, currency);
  const I = (
    id: string, name: string, kind: Ingredient['kind'], price: number, qty: number, unit: UnitId,
    yld: number, gPerCup: number | null = null,
  ): Ingredient => ({ id, name, kind, price: a(price), qty, unit, yield: yld, gPerCup, ex: true, history: [{ price: a(price), date: now }] });
  return {
    settings: { ...DEFAULT_SETTINGS, ...startingRates(currency, DEFAULT_SETTINGS) },
    ingredients: [
      I('pork', 'Ground pork', 'ing', 320, 1, 'kg', 100),
      I('singkamas', 'Jicama (singkamas)', 'ing', 60, 1, 'kg', 85),
      I('carrot', 'Carrots', 'ing', 90, 1, 'kg', 90),
      I('onion', 'Red onion', 'ing', 160, 1, 'kg', 90),
      I('egg', 'Eggs (medium)', 'ing', 250, 1, 'tray', 100),
      I('soy', 'Soy sauce', 'ing', 75, 1, 'L', 100),
      I('wrapper', 'Dumpling wrappers', 'ing', 55, 50, 'pc', 100),
      I('condensed', 'Condensed milk', 'ing', 72, 390, 'g', 100, 300),
      I('evap', 'Evaporated milk', 'ing', 45, 370, 'ml', 100),
      I('sugar', 'White sugar', 'ing', 85, 1, 'kg', 100, 200),
      I('vanilla', 'Vanilla', 'ing', 30, 60, 'ml', 100),
      I('clam', 'Small clamshell box', 'pack', 350, 100, 'pc', 100),
      I('saucecup', 'Sauce cup with lid', 'pack', 95, 100, 'pc', 100),
      I('llanera', 'Flan tin with lid', 'pack', 420, 30, 'pc', 100),
    ],
    recipes: [
      {
        id: 'siomai', name: 'Pork Siomai (10 pcs/pack)', servings: 10, unitName: 'pack', ex: true,
        lines: [
          { ingId: 'pork', qty: 1, unit: 'kg' }, { ingId: 'singkamas', qty: 200, unit: 'g' },
          { ingId: 'carrot', qty: 150, unit: 'g' }, { ingId: 'onion', qty: 100, unit: 'g' },
          { ingId: 'egg', qty: 2, unit: 'pc' }, { ingId: 'soy', qty: 3, unit: 'tbsp' },
          { ingId: 'wrapper', qty: 100, unit: 'pc' },
        ],
        packs: [{ ingId: 'clam', qty: 1 }, { ingId: 'saucecup', qty: 1 }],
        gasMin: 40, laborMin: 120,
        others: [{ name: 'Electricity (steamer)', amount: a(6) }, { name: 'Fare to the market', amount: a(4) }],
        simQty: 30, goal: a(5000), mode: 'margin', modeVal: 50, price: a(150),
        steps: [
          { text: 'Peel and finely chop the jicama, carrots and onion.' },
          { text: 'Mix the pork, chopped vegetables, eggs and soy sauce until sticky.' },
          { text: 'Put 1 heaping teaspoon of filling on each wrapper and fold up the sides.' },
          { text: 'Steam for 15 to 20 minutes until cooked through.' },
          { text: 'Pack 10 pieces per box with a sauce cup.' },
        ],
      },
      {
        id: 'flan', name: 'Leche Flan', servings: 4, unitName: 'tin', ex: true,
        lines: [
          { ingId: 'egg', qty: 10, unit: 'pc' }, { ingId: 'condensed', qty: 390, unit: 'g' },
          { ingId: 'evap', qty: 370, unit: 'ml' }, { ingId: 'sugar', qty: 1, unit: 'cup' },
          { ingId: 'vanilla', qty: 1, unit: 'tsp' },
        ],
        packs: [{ ingId: 'llanera', qty: 1 }],
        gasMin: 50, laborMin: 45, others: [], simQty: 20, goal: a(3000), mode: 'margin', modeVal: 50, price: a(120),
        steps: [
          { text: 'Melt the sugar in the tins over low heat until golden. Let it set.' },
          { text: 'Mix the egg yolks, condensed milk, evaporated milk and vanilla gently. Strain.' },
          { text: 'Pour into the tins and cover with foil.' },
          { text: 'Steam on low heat for 40 to 45 minutes until set.' },
          { text: 'Cool, then chill before selling.' },
        ],
      },
    ],
    combos: [
      {
        id: 'cb1', name: 'Merienda set', ex: true,
        items: [{ recipeId: 'siomai', qty: 1 }, { recipeId: 'flan', qty: 1 }],
        extras: [{ name: 'Bottled iced tea', cost: a(18) }],
        price: a(250),
      },
    ],
  };
}
