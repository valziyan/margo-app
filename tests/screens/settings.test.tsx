import { Appearance } from 'react-native';

import { BIZ, openApp, own, pick, screen, seed, store, tap, turnOn, type, wait } from '../app';

beforeEach(() => store.reset());
afterEach(() => jest.restoreAllMocks());

const settings = () => store.get(BIZ).settings;

describe('home', () => {
  test('a price that earns too little can be fixed in one tap, and undone', async () => {
    seed();
    store.set(`${BIZ}/recipes/flan`, { ...store.get(`${BIZ}/recipes/flan`), price: 20 });
    store.set(`${BIZ}/recipes/siomai`, { ...store.get(`${BIZ}/recipes/siomai`), price: 500 });
    await openApp('/');
    expect(screen.getByText('Needs attention')).toBeOnTheScreen();
    await tap(/^Change price to/);
    expect(store.get(`${BIZ}/recipes/flan`).price).toBeGreaterThan(20);
    await tap('Undo');
    expect(store.get(`${BIZ}/recipes/flan`).price).toBe(20);
  });

  test('the starting rates reminder goes away once checked', async () => {
    seed();
    own('flan');
    await openApp('/');
    await tap('They look right');
    expect(settings().ratesChecked).toBe(true);
    expect(screen.queryByText('Check your gas, wages and bills')).toBeNull();
  });
});

describe('gas, wages and bills', () => {
  test('amounts save while typing and zero is allowed for prices', async () => {
    seed();
    await openApp('/costs');
    await type('Price of one tank', '1,300');
    await type('Pay for one day', '');
    await type('Hours in that day', '30');
    await wait();
    expect(settings()).toMatchObject({ lpgPrice: 1300, wageDay: 0, wageHours: 24, lpgHours: 20 });
  });

  test('a bill can be added, switched off, changed, deleted and brought back', async () => {
    seed();
    await openApp('/costs');
    await tap('+ Add a cost');
    await tap('Add');
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    await type('Name', 'Permit');
    await pick('Every piece');
    await type('Amount', '3');
    await tap('Add');
    expect(settings().costs.at(-1)).toMatchObject({ name: 'Permit', amount: 3, type: 'piece', on: true });
    await turnOn('Count Permit', false);
    await wait();
    expect(settings().costs.at(-1).on).toBe(false);
    await tap(/^Permit/);
    await type('Amount', '4');
    await wait();
    expect(settings().costs.at(-1).amount).toBe(4);
    await tap('Delete');
    await wait();
    expect(settings().costs).toHaveLength(4);
    await tap('Undo');
    expect(settings().costs).toHaveLength(5);
  });
});

test('places you sell can be added, changed and deleted, but never the last one', async () => {
  seed();
  await openApp('/channels');
  await tap('+ Add a place');
  await type('Name', 'Weekend market');
  await type('Fee', '10');
  await tap('Add');
  expect(settings().channels.at(-1)).toMatchObject({ name: 'Weekend market', fee: 10 });
  await tap(/^Weekend market/);
  await tap('Delete');
  await tap(/^Delivery app/);
  await tap('Delete');
  await wait();
  expect(settings().channels).toHaveLength(1);
  await tap(/^Direct/);
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
});

test('a new target margin can be used for every recipe, and undone', async () => {
  seed();
  await openApp('/pricing');
  await type('Business name', 'Lina’s');
  await type('Target profit margin', '60');
  await tap('Use 60% for them too');
  await wait();
  expect(settings()).toMatchObject({ shop: 'Lina’s', targetMargin: 60 });
  expect(store.get(`${BIZ}/recipes/flan`).modeVal).toBe(60);
  await tap('Undo');
  expect(store.get(`${BIZ}/recipes/flan`).modeVal).toBe(50);
});

describe('currency', () => {
  test('converting changes every amount, and undo restores them', async () => {
    seed();
    await openApp('/pricing');
    await tap(/^Currency/);
    await type('Search', 'dollar');
    await tap('US dollar');
    await tap('Convert to USD');
    expect(screen.getByText('Enter the exchange rate.')).toBeOnTheScreen();
    await type(/^How many PHP is 1 USD/, '50');
    await tap('Convert to USD');
    await wait();
    expect(settings().currency).toBe('USD');
    expect(store.get(`${BIZ}/ingredients/pork`).price).toBeCloseTo(6.4);
    expect(store.get(`${BIZ}/recipes/siomai`).price).toBeCloseTo(3);
    await tap('Undo');
    await wait();
    expect(settings().currency).toBe('PHP');
    expect(store.get(`${BIZ}/ingredients/pork`).price).toBe(320);
  });

  test('keeping the numbers changes only the sign', async () => {
    seed();
    await openApp('/currency');
    await tap('Euro');
    await pick('Keep the numbers');
    await tap('Switch to EUR');
    await wait();
    expect(settings().currency).toBe('EUR');
    expect(store.get(`${BIZ}/ingredients/pork`).price).toBe(320);
  });
});

test('dark mode is remembered', async () => {
  seed();
  const spy = jest.spyOn(Appearance, 'setColorScheme');
  await openApp('/settings');
  await tap('Dark');
  expect(store.get('users/ana').theme).toBe('dark');
  expect(spy).toHaveBeenLastCalledWith('dark');
});
