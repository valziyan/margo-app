/**
 * The database refuses items that are too big (firebase/firestore.rules). A refused save is lost, so the
 * app has to stop people before that. tests/setup.ts also fails any test here whose save is refused.
 */
import { LIMITS } from '@/core/limits';

import { BIZ, field, openApp, pick, screen, seed, store, tap, type, wait } from '../app';
import { listMax, MONEY_MAX, refusal } from '../rules';

beforeEach(() => store.reset());

const flan = () => store.get(`${BIZ}/recipes/flan`);
const button = (name: string | RegExp) => screen.getAllByRole('button', { name }).at(-1);
const change = (path: string, patch: object) => store.set(path, { ...store.get(path), ...patch });

test('the app and the database agree on every limit', () => {
  expect(LIMITS).toEqual({
    amount: MONEY_MAX,
    lines: listMax('validRecipe', 'lines'),
    packs: listMax('validRecipe', 'packs'),
    steps: listMax('validRecipe', 'steps'),
    items: listMax('validCombo', 'items'),
    extras: listMax('validCombo', 'extras'),
  });
});

test('the stand-in database refuses what the rules refuse', () => {
  seed();
  const pork = store.get(`${BIZ}/ingredients/pork`);
  const at = `${BIZ}/ingredients/pork`;
  expect(refusal(at, pork)).toEqual([]);
  expect(refusal(at, { ...pork, price: -1 })).toHaveLength(1);
  expect(refusal(at, { ...pork, unit: 'sack' })).toHaveLength(1);
  expect(refusal(at, { ...pork, name: 'x'.repeat(121) })).toHaveLength(1);
  expect(refusal(at, { ...pork, yield: 0 })).toHaveLength(1);
  expect(refusal(at, { ...pork, color: 'red' })).toHaveLength(1);
  expect(refusal('shops/one', {})).toHaveLength(1);
  const shop = store.get(BIZ);
  expect(refusal(BIZ, shop)).toEqual([]);
  expect(refusal(BIZ, { ...shop, onboarded: 'yes' })).toHaveLength(1);
  expect(refusal(BIZ, { ...shop, settings: 'none' })).toHaveLength(1);
  expect(refusal(BIZ, { ...shop, settings: { ...shop.settings, currency: 'TOOLONGCODE' } })).toHaveLength(1);
  expect(refusal(BIZ, { ...shop, settings: { ...shop.settings, ratesChecked: 'yes' } })).toHaveLength(1);
});

test.each([
  ['steps', '+ Add a step', { text: 'Stir' }],
  ['lines', '+ Add ingredient', { ingId: 'egg', qty: 1, unit: 'pc' }],
  ['packs', '+ Add packaging', { ingId: 'box', qty: 1 }],
] as const)('a recipe that is full of %s says so instead of losing the save', async (list, add, row) => {
  seed();
  change(`${BIZ}/recipes/flan`, { [list]: Array(LIMITS[list]).fill(row) });
  await openApp('/recipe/flan');
  expect(button(add)).toBeDisabled();
  expect(screen.getByText(new RegExp(`up to ${LIMITS[list]}`))).toBeOnTheScreen();
  await type('Product name', 'Still saves');
  await wait();
  expect(flan().name).toBe('Still saves');
});

test('undo never brings a full list over the limit', async () => {
  seed();
  change(`${BIZ}/recipes/flan`, { steps: Array(LIMITS.steps).fill({ text: 'Stir' }) });
  await openApp('/recipe/flan');
  await tap('Delete step 1');
  await tap('+ Add a step');
  await tap('Undo');
  await wait();
  expect(flan().steps).toHaveLength(LIMITS.steps);
});

test('a full combo takes no more products or extras, but its counts still change', async () => {
  seed();
  const recipe = store.get(`${BIZ}/recipes/flan`);
  const ids = Array.from({ length: LIMITS.items }, (_, i) => `r${i}`);
  ids.forEach((id) => store.set(`${BIZ}/recipes/${id}`, { ...recipe, name: `Cake ${id}` }));
  change(`${BIZ}/combos/cb1`, { items: ids.map((recipeId) => ({ recipeId, qty: 1 })), extras: Array(LIMITS.extras).fill({ name: 'Water', cost: 10 }) });
  await openApp('/combo/cb1');
  expect(button('One more Leche Flan')).toBeDisabled();
  expect(button('+ Add an extra')).toBeDisabled();
  await tap('One more Cake r0');
  await wait();
  expect(store.get(`${BIZ}/combos/cb1`).items[0]).toEqual({ recipeId: 'r0', qty: 2 });
});

test('an amount that is too big is explained and never saved', async () => {
  seed();
  await openApp('/recipe/flan');
  await type(/^Your price per/, '999999999');
  expect(screen.getByText('The most you can enter is 100,000,000.')).toBeOnTheScreen();
  await wait();
  expect(flan().price).toBe(LIMITS.amount);
});

test.each(['Price you pay', 'For how much'])('an ingredient can’t be saved when “%s” is too big', async (label) => {
  seed();
  await openApp('/ingredient/pork');
  const before = store.get(`${BIZ}/ingredients/pork`);
  await type(label, '100000001');
  await tap('Save');
  expect(screen.getByText('The most you can enter is 100,000,000.')).toBeOnTheScreen();
  expect(store.get(`${BIZ}/ingredients/pork`)).toEqual(before);
});

test('a conversion that makes a price too big is stopped, and nothing changes', async () => {
  seed();
  change(`${BIZ}/ingredients/pork`, { price: 500_000 });
  await openApp('/currency');
  await tap('Vietnamese dong');
  await type(/^How many VND is 1 PHP/, '450');
  await tap('Convert to VND');
  expect(screen.getByText(/too big for Margo/)).toBeOnTheScreen();
  await wait();
  expect(store.get(BIZ).settings.currency).toBe('PHP');
  expect(store.get(`${BIZ}/ingredients/pork`).price).toBe(500_000);
  await pick('Keep the numbers');
  await tap('Switch to VND');
  expect(store.get(BIZ).settings.currency).toBe('VND');
});

test('the longest names people can type are accepted', async () => {
  seed();
  await openApp('/recipe/flan');
  const name = field('Product name');
  await type('Product name', 'ñ'.repeat(name.props.maxLength));
  await wait();
  expect(flan().name).toHaveLength(100);
});
