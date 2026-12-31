/** What went wrong when Margo was used as different sellers would, from one product to a big kitchen. */
import { within } from '@testing-library/react-native';

import { answerAlerts, BIZ, field, goBack, openApp, own, screen, seed, store, tap, type, wait } from '../app';

beforeEach(() => store.reset());
afterEach(() => jest.restoreAllMocks());

/** A kitchen with this many dishes. Their ids are in a different order from their names. */
function manyDishes(n: number) {
  const { ex: _ex, ...dish } = store.get(`${BIZ}/recipes/siomai`);
  for (let i = 0; i < n; i++) store.set(`${BIZ}/recipes/z${String(n - i).padStart(3, '0')}`, { ...dish, name: `Dish ${String(i).padStart(3, '0')}`, price: 60 });
}
/** Dishes on the Recipes tab. Home stays mounted behind it, and its rows show no cost. */
const listed = () => screen.queryAllByRole('button', { name: /^Dish \d+.*Cost per/ }).map((b) => within(b).getByText(/^Dish/).props.children as string);

test('a price typed the Indonesian way is not a thousand times too small', async () => {
  seed({ examples: false, settings: { currency: 'IDR', roundTo: 500 } });
  await openApp('/ingredients');
  await tap('Add your first ingredient');
  await type('Name', 'Beras');
  await type('Price you pay', '15.000');
  await tap('Save');
  await wait();
  expect(Object.values(store.list(`${BIZ}/ingredients`))).toMatchObject([{ price: 15000, history: [{ price: 15000 }] }]);
});

test('a selling price with dots is read the same way', async () => {
  seed({ settings: { currency: 'VND', roundTo: 1000 } });
  await openApp('/recipe/siomai');
  await type(/^Your price per/, '45.000');
  await wait();
  expect(store.get(`${BIZ}/recipes/siomai`).price).toBe(45000);
});

test('many recipes are in order and can be searched', async () => {
  seed();
  manyDishes(12);
  await openApp('/recipes');
  expect(listed()[0]).toBe('Dish 000');
  await type('Search recipes', 'dish 007');
  expect(listed()).toEqual(['Dish 007']);
  await type('Search recipes', 'nothing like this');
  expect(screen.getByText('Nothing matches “nothing like this”.')).toBeOnTheScreen();
});

test('a combo can find a product by name, and keeps the picked ones in sight', async () => {
  seed();
  manyDishes(12);
  await openApp('/combo/cb1');
  await type('Search products', 'dish 007');
  expect(screen.getByRole('button', { name: 'One more Dish 007' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'One more Dish 006' })).toBeNull();
  expect(screen.getByRole('button', { name: 'One less Leche Flan' })).toBeOnTheScreen();
});

test('Home shows the first few products that need attention, then the rest', async () => {
  seed();
  manyDishes(12);
  await openApp('/');
  expect(screen.getAllByRole('button', { name: /^Change price to/ })).toHaveLength(5);
  await tap('Show all 14');
  expect(screen.getAllByRole('button', { name: /^Change price to/ })).toHaveLength(14);
});

test('Home puts products that lose money before the others', async () => {
  seed();
  manyDishes(12);
  store.set(`${BIZ}/recipes/a`, { ...store.get(`${BIZ}/recipes/siomai`), name: 'Zucchini', price: 10 });
  for (const id of Object.keys(store.list(`${BIZ}/recipes`))) if (id.startsWith('z')) store.set(`${BIZ}/recipes/${id}`, { ...store.get(`${BIZ}/recipes/${id}`), price: 100 });
  await openApp('/');
  expect(within(screen.getAllByRole('button', { name: /Suggested/ })[0]).getByText('Zucchini')).toBeOnTheScreen();
});

test('an ingredient now bought by the piece asks for a new amount, not for cups', async () => {
  seed();
  own('siomai');
  store.set(`${BIZ}/ingredients/pork`, { ...store.get(`${BIZ}/ingredients/pork`), unit: 'pc' });
  await openApp('/recipe/siomai');
  expect(screen.getByText('You buy this another way now. Tap to enter the amount again.')).toBeOnTheScreen();
  await tap(/^Ground pork/);
  expect(screen.queryByLabelText(/^Grams in one cup/)).toBeNull();
  expect(field('How much one batch uses').props.value).toBe('');
  await type('How much one batch uses', '2');
  await tap('Done');
  await wait();
  expect(store.get(`${BIZ}/recipes/siomai`).lines[0]).toMatchObject({ ingId: 'pork', qty: 2, unit: 'pc' });
});

test('opening an ingredient does not reread a price nobody touched', async () => {
  seed({ settings: { currency: 'IDR' } });
  const pork = { ...store.get(`${BIZ}/ingredients/pork`), price: 1.234 };
  store.set(`${BIZ}/ingredients/pork`, pork);
  await openApp('/ingredient/pork');
  await goBack();
  expect(store.get(`${BIZ}/ingredients/pork`)).toEqual(pork);
});

test('a search can still be cleared after deleting leaves a short list', async () => {
  seed();
  manyDishes(4);
  await openApp('/recipes');
  await type('Search recipes', 'dish 003');
  await tap(/^Dish 003/);
  answerAlerts('Delete');
  await tap('Delete recipe');
  await wait();
  await type('Search recipes', '');
  expect(listed()).toEqual(['Dish 000', 'Dish 001', 'Dish 002']);
});
