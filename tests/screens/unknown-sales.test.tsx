/** Monthly bills when the seller has, or hasn't, an idea of how much they sell. */
import { BIZ, field, go, openApp, own, pick, screen, seed, store, tap, type, wait } from '../app';

beforeEach(() => store.reset());

const settings = () => store.get(BIZ).settings;
const newSeller = () => {
  seed({ settings: { salesKnown: undefined } });
  const s = settings();
  delete s.salesKnown;
  store.set(BIZ, { settings: s, onboarded: true });
  own('siomai');
};

test('a seller who does not know yet gets a cost without bills and a daily target', async () => {
  newSeller();
  await openApp('/recipe/siomai');
  await pick('I don’t know yet');
  await wait();
  expect(settings().salesKnown).toBe(false);
  expect(screen.getByText(/leaves monthly bills out of each cost/)).toBeOnTheScreen();
  expect(screen.getAllByText('Cost per pack, before bills')[0]).toBeOnTheScreen();
  expect(screen.getAllByText(/of every ₱100 is left for bills and profit/).length).toBeGreaterThan(0);
  await go('/');
  expect(screen.getByText('Each selling day')).toBeOnTheScreen();
});

test('typing a daily number shares the bills, and the question stays while typing', async () => {
  newSeller();
  await openApp('/recipe/siomai');
  await pick('I have a rough idea');
  await type('How many you sell in a day', '5');
  await wait();
  await type('How many you sell in a day', '50');
  await wait();
  expect(settings()).toMatchObject({ salesKnown: true, monthlyUnits: 1300 });
  expect(screen.getAllByText('Full cost per pack')[0]).toBeOnTheScreen();
});

test('changing the days open keeps the number sold each day', async () => {
  seed({ settings: { monthlyUnits: 1300 } });
  await openApp('/costs');
  expect(field('How many you sell in a day').props.value).toBe('50');
  await type('Days you sell in a month', '20');
  await wait();
  expect(settings()).toMatchObject({ openDays: 20, monthlyUnits: 1000 });
});

test('saying the amounts look right does not pretend the sales are known', async () => {
  newSeller();
  await openApp('/');
  await tap('They look right');
  await wait();
  expect(settings()).toMatchObject({ ratesChecked: true, salesKnown: false });
});

test('a seller who answered before is not asked again on a recipe', async () => {
  seed();
  own('siomai');
  await openApp('/recipe/siomai');
  expect(screen.queryByText(/About how many do you sell/)).toBeNull();
});
