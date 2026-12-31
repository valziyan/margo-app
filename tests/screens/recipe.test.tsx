import { answerAlerts, BIZ, go, openApp, pick, screen, seed, store, tap, turnOn, type, wait } from '../app';

beforeEach(() => store.reset());
afterEach(() => jest.restoreAllMocks());

const recipes = () => Object.values(store.list(`${BIZ}/recipes`));
const siomai = () => store.get(`${BIZ}/recipes/siomai`);

test('typing a name for the first recipe saves it and keeps the page open', async () => {
  seed({ examples: false });
  await openApp('/recipes');
  await tap('Make your first recipe');
  for (const text of ['C', 'Ch', 'Chi']) await type('Product name', text);
  expect(recipes()).toHaveLength(0);
  await wait();
  expect(recipes()).toMatchObject([{ name: 'Chi', servings: 10, lines: [] }]);
  await type('Product name', 'Chicken adobo');
  await wait();
  expect(recipes()).toMatchObject([{ name: 'Chicken adobo' }]);
  expect(screen.getByDisplayValue('Chicken adobo')).toBeOnTheScreen();
});

test('going back right after typing still saves', async () => {
  seed({ examples: false });
  await openApp('/recipes');
  await tap('Make your first recipe');
  await type('Product name', 'Turon');
  await tap('‹ Recipes');
  await wait();
  expect(recipes()).toMatchObject([{ name: 'Turon' }]);
});

test('opening a new recipe and leaving it empty saves nothing', async () => {
  seed({ examples: false });
  await openApp('/recipes');
  await tap('Make your first recipe');
  await wait();
  await tap('‹ Recipes');
  await wait();
  expect(recipes()).toHaveLength(0);
});

test('adding an ingredient shows a cost and a suggested price that can be used', async () => {
  seed();
  await openApp('/recipes');
  await tap('New recipe');
  await type('Product name', 'Pork patty');
  await tap('+ Add ingredient');
  await type('Search', 'pork');
  await tap(/Ground pork/);
  await tap('Add to recipe');
  expect(screen.getByText('Enter how much you use.')).toBeOnTheScreen();
  await type('How much one batch uses', '500');
  expect(screen.getByText('₱160.00')).toBeOnTheScreen();
  await tap('Add to recipe');
  await tap(/^Use ₱/);
  await wait();
  const saved = recipes().find((r) => r.name === 'Pork patty');
  expect(saved.lines).toEqual([{ ingId: 'pork', qty: 500, unit: 'g' }]);
  expect(saved.price).toBeGreaterThan(16);
});

test('a new ingredient can be made inside a recipe', async () => {
  seed({ examples: false });
  await openApp('/recipes');
  await tap('Make your first recipe');
  await tap('+ Add ingredient');
  await type('Name', 'Flour');
  await type('Price you pay', '60');
  await tap('Save and continue');
  await type('How much one batch uses', '250');
  await tap('Add to recipe');
  await wait();
  const [[id, flour]] = Object.entries(store.list(`${BIZ}/ingredients`));
  expect(flour).toMatchObject({ name: 'Flour', price: 60, unit: 'kg' });
  expect(recipes()).toMatchObject([{ lines: [{ ingId: id, qty: 250, unit: 'g' }] }]);
});

test('measuring by the cup asks for the grams in one cup once', async () => {
  seed();
  await openApp('/recipe/siomai');
  await tap('+ Add ingredient');
  await tap(/^Carrots/);
  await type('How much one batch uses', '1');
  await pick('cup');
  await tap('Add to recipe');
  expect(screen.getByText('Enter the grams in one cup.')).toBeOnTheScreen();
  await type(/^Grams in one cup/, '120');
  await tap('Add to recipe');
  await wait();
  expect(store.get(`${BIZ}/ingredients/carrot`).gPerCup).toBe(120);
  expect(siomai().lines.at(-1)).toEqual({ ingId: 'carrot', qty: 1, unit: 'cup' });
});

test('packaging can be added, changed and removed, with undo', async () => {
  seed();
  await openApp('/recipe/flan');
  await tap('+ Add packaging');
  await tap(/^Sauce cup/);
  await tap('Add to recipe');
  await tap(/^Sauce cup/);
  await type(/^How many for one/, '2');
  await tap('Done');
  await wait();
  expect(store.get(`${BIZ}/recipes/flan`).packs).toEqual([{ ingId: 'llanera', qty: 1 }, { ingId: 'saucecup', qty: 2 }]);
  await tap(/^Sauce cup/);
  await tap('Remove from recipe');
  await wait();
  expect(store.get(`${BIZ}/recipes/flan`).packs).toHaveLength(1);
  await tap('Undo');
  await wait();
  expect(store.get(`${BIZ}/recipes/flan`).packs).toHaveLength(2);
});

test('batch size, time and other costs are saved', async () => {
  seed();
  await openApp('/recipe/siomai');
  await type('One batch makes', '12');
  await type('Sold by the', 'box');
  await type('Cooking time', '12,5');
  await type('Work time', '');
  await tap('+ Add other cost');
  await type('Other cost', 'Ice');
  await type('Per batch', '20');
  await wait();
  expect(siomai()).toMatchObject({ servings: 12, unitName: 'box', gasMin: 12.5, laborMin: 0 });
  expect(siomai().others.at(-1)).toEqual({ name: 'Ice', amount: 20 });
  await tap('Remove Ice');
  await wait();
  expect(siomai().others).toHaveLength(2);
});

test('the profit margin can’t go over 90 and an empty batch size keeps the last number', async () => {
  seed();
  await openApp('/recipe/siomai');
  await type('Profit margin you want', '95');
  await type('One batch makes', '');
  await wait();
  expect(siomai()).toMatchObject({ modeVal: 90, servings: 10 });
  expect(screen.getByText(/90% is the most/)).toBeOnTheScreen();
});

test('steps can be written, timed, moved, deleted and used for the cost', async () => {
  seed({ examples: false });
  await openApp('/recipes');
  await tap('Make your first recipe');
  await tap('+ Add a step');
  await type('Step 1', 'Chop');
  await tap('+ Add a step');
  await type('Step 2', 'Boil');
  await tap('+ time (optional)');
  await type('Minutes for step 2', '30');
  await turnOn('Step 2 is on the stove');
  await tap('Use the step times');
  await tap('Move step 2 up');
  await wait();
  expect(recipes()).toMatchObject([{ gasMin: 30, laborMin: 30, steps: [{ text: 'Boil', min: 30, stove: true }, { text: 'Chop' }] }]);
  await tap('Delete step 1');
  await wait();
  expect(recipes()[0].steps).toEqual([{ text: 'Chop' }]);
});

test('deleting a recipe warns about its combos, and nothing brings it back', async () => {
  seed();
  await openApp('/recipes');
  await tap(/^Pork Siomai/);
  await type('Product name', 'Edited just before');
  const alert = answerAlerts('Delete');
  await tap('Delete recipe');
  await wait(2000);
  expect(alert.mock.calls[0][1]).toContain('Merienda set');
  expect(siomai()).toBeUndefined();
  expect(screen.queryByText('Edited just before')).toBeNull();
});

test('a recipe with a deleted ingredient explains the problem instead of a wrong price', async () => {
  seed();
  const r = siomai();
  store.set(`${BIZ}/recipes/siomai`, { ...r, lines: [...r.lines, { ingId: 'gone', qty: 1, unit: 'g' }] });
  await openApp('/recipe/siomai');
  expect(screen.getByText('Missing ingredient')).toBeOnTheScreen();
  expect(screen.getByText(/This cost is too low/)).toBeOnTheScreen();
  expect(screen.queryByText(/^Suggested price per/)).toBeNull();
  await tap(/^Missing ingredient/);
  await tap(/^Eggs/);
  // It was in grams and eggs are counted, so the old number means nothing.
  await tap('Done');
  expect(screen.getByText('Enter how much you use.')).toBeOnTheScreen();
  await type('How much one batch uses', '3');
  await tap('Done');
  await wait();
  expect(siomai().lines.at(-1)).toMatchObject({ ingId: 'egg', qty: 3, unit: 'pc' });
});

test('a link to a recipe that no longer exists says so', async () => {
  seed();
  await openApp('/recipe/nothing');
  expect(screen.getByText('This recipe was deleted.')).toBeOnTheScreen();
});

describe('simple and full cost', () => {
  /** 500 g of a ₱200 kilo makes 10 pieces: ₱10 of chicken in each. */
  const chicken = { name: 'Chicken', kind: 'ing', price: 200, qty: 1, unit: 'kg', yield: 100 };
  const start = async () => {
    seed({ examples: false });
    store.set(`${BIZ}/ingredients/chicken`, chicken);
    await openApp('/recipes');
    await tap('Make your first recipe');
    await type('Product name', 'Adobo');
    await tap('+ Add ingredient');
    await tap(/^Chicken/);
    await type('How much one batch uses', '500');
    await tap('Add to recipe');
  };

  test('a first recipe counts only what was entered, with no hidden bills', async () => {
    await start();
    await wait();
    expect(screen.getByText('Ingredients and packaging per piece')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Use ₱30' })).toBeOnTheScreen();
    expect(screen.queryByText('Business costs')).toBeNull();
    expect(screen.queryByLabelText('Work time')).toBeNull();
    expect(recipes()).toMatchObject([{ useBiz: false, modeVal: 65 }]);
    await tap('Use ₱30');
    expect(screen.getByText('Good price')).toBeOnTheScreen();
    expect(screen.queryByText(/profit per/i)).toBeNull();
  });

  test('gas, labor and bills can be added, and turned off without losing what was typed', async () => {
    await start();
    await tap('+ Add gas, labor and bills');
    expect(screen.getByText('Business costs')).toBeOnTheScreen();
    expect(screen.getByText(/typical amounts, not yours. So are ₱1,150/)).toBeOnTheScreen();
    await type('Work time', '60');
    await wait();
    // ₱10 of chicken, ₱7.50 of labor and ₱3.83 of bills.
    expect(screen.getAllByText('₱21.33').length).toBeGreaterThan(0);
    expect(recipes()).toMatchObject([{ useBiz: true, modeVal: 50, laborMin: 60 }]);
    await turnOn('Count these in the cost', false);
    await wait();
    expect(screen.queryByText('₱21.33')).toBeNull();
    expect(recipes()).toMatchObject([{ useBiz: false, modeVal: 65, laborMin: 60 }]);
  });

  test('costs typed without any ingredient can be turned off and on again', async () => {
    seed();
    store.set(`${BIZ}/recipes/siomai`, { ...siomai(), lines: [], packs: [] });
    await openApp('/recipe/siomai');
    await turnOn('Count these in the cost', false);
    await tap('+ Add gas, labor and bills');
    await wait();
    expect(siomai().useBiz).toBe(true);
    expect(screen.getByDisplayValue('Fare to the market')).toBeOnTheScreen();
  });

  test('Home asks about bills only once a recipe counts them', async () => {
    await start();
    await wait();
    await go('/');
    expect(screen.queryByText('Check your gas, wages and bills')).toBeNull();
    expect(screen.queryByText('Monthly bills')).toBeNull();
  });
});
