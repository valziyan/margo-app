/** Opens every screen with a full shop, an empty shop, and data saved by older versions. */
import { BIZ, openApp, screen, seed, store } from '../app';

const SCREENS: [string, string | RegExp][] = [
  ['/', 'Ana’s Kitchen ▾'],
  ['/recipes', 'Recipes'],
  ['/ingredients', 'Ingredients'],
  ['/settings', 'Settings'],
  ['/recipe/siomai', 'How to make it'],
  ['/combo/cb1', 'What’s in it'],
  ['/ingredient/pork', 'Edit item'],
  ['/ingredient/new', 'New item'],
  ['/costs', 'Gas, wages and bills'],
  ['/cost/c1', 'Edit cost'],
  ['/cost/new', 'Add a cost'],
  ['/channels', 'Where you sell'],
  ['/channel/ch1', 'Edit place'],
  ['/channel/new', 'Add a place'],
  ['/pricing', 'Business and prices'],
  ['/currency', 'Currency'],
  ['/businesses', 'Your businesses'],
  ['/business-new', 'Add a business'],
  ['/delete-account', 'Delete account'],
];

beforeEach(() => store.reset());

test.each(SCREENS)('%s opens with a full shop', async (url, title) => {
  seed();
  await openApp(url);
  expect(screen.getAllByText(title).length).toBeGreaterThan(0);
  expect(screen.queryAllByText(/NaN|undefined|Infinity|\[object/)).toHaveLength(0);
});

const NEEDS_DATA = ['/recipe/siomai', '/combo/cb1', '/ingredient/pork'];
test.each(SCREENS.filter(([u]) => !NEEDS_DATA.includes(u)))('%s opens with an empty shop', async (url, title) => {
  seed({ examples: false });
  await openApp(url);
  expect(screen.getAllByText(title).length).toBeGreaterThan(0);
  expect(screen.queryAllByText(/NaN|undefined|Infinity|\[object/)).toHaveLength(0);
});

test('a sparse recipe and a currency symbol from an older version still open', async () => {
  seed({ settings: { currency: '₱' } });
  store.set(`${BIZ}/recipes/old`, { name: 'Old', servings: 1, unitName: '', lines: [], packs: [], others: [], mode: 'margin', modeVal: 50, price: 0 });
  await openApp('/recipe/old');
  expect(screen.getByDisplayValue('Old')).toBeOnTheScreen();
});
