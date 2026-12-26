import { answerAlerts, BIZ, goBack, openApp, screen, seed, store, tap, type, wait } from '../app';

beforeEach(() => store.reset());
afterEach(() => jest.restoreAllMocks());

const items = () => Object.values(store.list(`${BIZ}/ingredients`));
const combos = () => Object.values(store.list(`${BIZ}/combos`));

describe('ingredients', () => {
  test('the form explains what is missing, then saves', async () => {
    seed({ examples: false });
    await openApp('/ingredients');
    await tap('Add your first ingredient');
    await tap('Save');
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter the price you pay.')).toBeOnTheScreen();
    expect(items()).toHaveLength(0);
    await type('Name', ' Rice ');
    await type('Price you pay', '1,250');
    await type('For how much', '25');
    await tap('Save');
    await wait();
    expect(items()).toMatchObject([{ name: 'Rice', price: 1250, qty: 25, unit: 'kg', history: [{ price: 1250 }] }]);
  });

  test('a new price is kept when the page closes without Save, once', async () => {
    seed();
    await openApp('/ingredients');
    await tap(/^Ground pork/);
    for (const p of ['3', '34', '340']) await type('Price you pay', p);
    await goBack();
    const pork = store.get(`${BIZ}/ingredients/pork`);
    expect(pork.price).toBe(340);
    expect(pork.history.map((h: { price: number }) => h.price)).toEqual([320, 340]);
  });

  test('deleting one names the recipes that use it', async () => {
    seed();
    await openApp('/ingredients');
    await tap(/^Eggs/);
    const alert = answerAlerts('Delete');
    await tap('Delete');
    await wait();
    expect(alert.mock.calls[0][1]).toContain('Leche Flan');
    expect(store.get(`${BIZ}/ingredients/egg`)).toBeUndefined();
  });

  test('search narrows the list', async () => {
    seed();
    await openApp('/ingredients');
    await type('Search', 'milk');
    expect(screen.getByText('Condensed milk')).toBeOnTheScreen();
    expect(screen.queryByText('Carrots')).toBeNull();
    await type('Search', 'zzz');
    expect(screen.getByText('Nothing matches “zzz”.')).toBeOnTheScreen();
  });
});

describe('combos', () => {
  test('one can be made, priced and saved', async () => {
    seed();
    await openApp('/recipes');
    await tap('+ New combo');
    await type('Combo name', 'Party tray');
    await tap('One more Leche Flan');
    await tap('One more Leche Flan');
    await tap('One more Pork Siomai (10 pcs/pack)');
    await tap('One less Pork Siomai (10 pcs/pack)');
    await tap('+ Add an extra');
    await type('Extra', 'Water');
    await type('Your cost', '10');
    await tap(/^Use ₱/);
    await wait();
    const made = combos().find((c) => c.name === 'Party tray');
    expect(made).toMatchObject({ items: [{ recipeId: 'flan', qty: 2 }], extras: [{ name: 'Water', cost: 10 }] });
    expect(made.price).toBeGreaterThan(0);
  });

  test('one with a deleted product says so and can be repaired', async () => {
    seed();
    store.set(`${BIZ}/combos/cb1`, { ...store.get(`${BIZ}/combos/cb1`), items: [{ recipeId: 'gone', qty: 1 }, { recipeId: 'flan', qty: 1 }] });
    await openApp('/combo/cb1');
    expect(screen.getByText(/in this combo was deleted/)).toBeOnTheScreen();
    await tap('Remove from combo');
    await wait();
    expect(combos()[0].items).toEqual([{ recipeId: 'flan', qty: 1 }]);
  });

  test('one can be deleted', async () => {
    seed();
    await openApp('/recipes');
    await tap(/^Merienda set/);
    answerAlerts('Delete');
    await tap('Delete combo');
    await wait();
    expect(combos()).toHaveLength(0);
  });
});
