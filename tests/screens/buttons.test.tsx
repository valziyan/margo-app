/** Buttons and moments the other screen tests don't reach. */
import { BIZ, goBack, openApp, own, screen, seed, store, tap, type, wait } from '../app';

beforeEach(() => store.reset());

const settings = () => store.get(BIZ).settings;

test('a combo with only an extra in it is kept when going back', async () => {
  seed();
  await openApp('/combo/new1?isNew=1');
  await tap('+ Add an extra');
  await type('Extra', 'Bottled water');
  await goBack();
  expect(store.get(`${BIZ}/combos/new1`)).toMatchObject({ extras: [{ name: 'Bottled water', cost: 0 }] });
});

test('an extra can be taken out of a combo', async () => {
  seed();
  store.set(`${BIZ}/combos/cb1`, { ...store.get(`${BIZ}/combos/cb1`), extras: [{ name: 'Water', cost: 10 }, { name: 'Cola', cost: 20 }] });
  await openApp('/combo/cb1');
  await tap('Remove Water');
  await wait();
  expect(store.get(`${BIZ}/combos/cb1`).extras).toEqual([{ name: 'Cola', cost: 20 }]);
});

test('Home says the starting rates are right in one tap', async () => {
  seed({ settings: { ratesChecked: false } });
  own('flan');
  await openApp('/');
  await tap('They look right');
  expect(settings().ratesChecked).toBe(true);
  expect(screen.queryByText('Check your gas, wages and bills')).toBeNull();
});

test('a business with no rates yet is asked to add them, not to check them', async () => {
  seed({ settings: { ratesChecked: false, lpgPrice: 0, wageDay: 0, costs: [] } });
  own('flan');
  await openApp('/');
  await tap('Add them');
  await tap('These are right');
  expect(settings().ratesChecked).toBe(true);
});

test('Home can always start another product', async () => {
  seed();
  own('siomai');
  await openApp('/');
  await tap('Cost a product');
  await type('Product name', 'Turon');
  await wait();
  expect(Object.values(store.list(`${BIZ}/recipes`)).map((r) => r.name)).toContain('Turon');
});

test('Home leads an empty shop to its first recipe', async () => {
  seed({ examples: false });
  await openApp('/');
  await tap('Cost a product');
  await type('Product name', 'Puto');
  await wait();
  expect(Object.values(store.list(`${BIZ}/recipes`))).toMatchObject([{ name: 'Puto' }]);
});

test('Home points to a recipe whose ingredient was deleted, and tapping opens it', async () => {
  seed();
  store.set(`${BIZ}/recipes/flan`, { ...store.get(`${BIZ}/recipes/flan`), lines: [{ ingId: 'gone', qty: 1, unit: 'g' }] });
  await openApp('/');
  await tap(/Something in this recipe is missing/);
  expect(screen.getByText('Missing ingredient')).toBeOnTheScreen();
});

test('gas, wages and sales amounts all save', async () => {
  seed();
  await openApp('/costs');
  await type('Hours of cooking from one tank', '40');
  await type('Hours in that day', '99');
  await type('Pieces you sell in a month', '1500');
  await type('Days you sell in a month', '20');
  await wait();
  expect(settings()).toMatchObject({ lpgHours: 40, wageHours: 24, monthlyUnits: 1500, openDays: 20 });
});

test('prices round to the step that was typed', async () => {
  seed();
  await openApp('/pricing');
  await type('Round prices up to the nearest', '10');
  await wait();
  expect(settings().roundTo).toBe(10);
  await goBack();
});

test('a rate that looks upside down gets a warning', async () => {
  seed();
  await openApp('/currency');
  await tap('US dollar');
  await type(/^How many PHP is 1 USD/, '0.017');
  expect(screen.getByText(/That rate looks unusual/)).toBeOnTheScreen();
});

test('any currency can be picked at the start', async () => {
  seed({ examples: false });
  store.set(BIZ, { ...store.get(BIZ), onboarded: false });
  await openApp('/');
  await tap(/^More currencies/);
  await type('Search', 'yen');
  await tap('Japanese yen');
  await tap('Start with a blank list');
  await wait();
  expect(settings()).toMatchObject({ currency: 'JPY', wageDay: 0 });
});

test.each([
  [/^Gas, wages and bills/, 'Cooking gas'],
  [/^Business and prices/, 'Business name'],
  [/^Where you sell/, '+ Add a place'],
  ['+ Add a business', 'Add a business'],
  ['Delete my account', 'Delete account'],
] as const)('Settings: %s opens its page', async (row, title) => {
  seed();
  await openApp('/settings');
  await tap(row);
  expect(screen.getAllByText(title).length).toBeGreaterThan(0);
});
