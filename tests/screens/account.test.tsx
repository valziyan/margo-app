import { recordError } from '@react-native-firebase/crashlytics';

import { answerAlerts, BIZ, openApp, pick, screen, seed, store, tap, turnOn, type, wait } from '../app';
import { authState, google } from '../fake-auth';
import { faults } from '../fake-firestore';

beforeEach(() => {
  store.reset();
  jest.mocked(recordError).mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const businesses = () => store.list('users/ana/businesses');

describe('signing in', () => {
  test('a new person gets a first business and the welcome questions', async () => {
    await openApp('/', { signedIn: false });
    await tap('Continue with Google');
    await wait();
    expect(screen.getByText('Welcome to Margo')).toBeOnTheScreen();
    await type('Shop name', ' Ana’s ');
    await type('Profit margin you aim for', '40');
    await tap('Start with a blank list');
    await wait();
    expect(store.get(BIZ)).toMatchObject({ onboarded: true, settings: { shop: 'Ana’s', targetMargin: 40, currency: 'PHP' } });
    expect(store.list(`${BIZ}/recipes`)).toEqual({});
    expect(screen.getAllByText('Make your first recipe').length).toBeGreaterThan(0);
  });

  test('examples come in the chosen currency', async () => {
    await openApp();
    await wait();
    await pick('US dollar');
    await tap('Start with examples');
    await wait();
    expect(store.get(BIZ).settings).toMatchObject({ currency: 'USD', lpgPrice: 0, wageDay: 0 });
    expect(Object.keys(store.list(`${BIZ}/recipes`))).toEqual(['flan', 'siomai']);
    expect(store.get(`${BIZ}/ingredients/pork`).price).toBeLessThan(50);
  });

  test('closing the Google sheet changes nothing, and a failure is explained', async () => {
    const alert = answerAlerts('OK');
    await openApp('/', { signedIn: false });
    google.next = 'cancel';
    await tap('Continue with Google');
    expect(alert).not.toHaveBeenCalled();
    google.next = 'fail';
    await tap('Continue with Google');
    await wait();
    expect(alert).toHaveBeenCalledWith("Couldn't sign in", 'No connection');
    expect(screen.queryByRole('button', { name: 'Test sign-in' })).toBeNull();
  });

  test('signing out returns to the sign-in page and keeps the data', async () => {
    seed();
    await openApp('/settings');
    await tap('Sign out');
    await wait();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeOnTheScreen();
    expect(Object.keys(store.list(`${BIZ}/recipes`))).toHaveLength(2);
  });
});

describe('several businesses', () => {
  test('a second one can copy ingredients and has its own recipes', async () => {
    seed();
    await openApp('/settings');
    await tap('+ Add a business');
    await type('Business name', 'Weekend bakery');
    await turnOn(/^Copy my ingredient list/);
    await tap('Continue');
    await wait();
    expect(screen.getByText('Set up your new business')).toBeOnTheScreen();
    await tap('Start with a blank list');
    await wait();
    const id = Object.keys(businesses()).find((b) => b !== 'main')!;
    expect(store.get('users/ana').activeBusiness).toBe(id);
    expect(Object.keys(store.list(`users/ana/businesses/${id}/ingredients`))).toHaveLength(14);
    expect(store.list(`users/ana/businesses/${id}/recipes`)).toEqual({});
    await tap('Switch business');
    await tap(/Ana’s Kitchen/);
    await wait();
    expect(store.get('users/ana').activeBusiness).toBe('main');
  });

  test('setting one up can be cancelled', async () => {
    seed();
    await openApp('/business-new');
    await type('Business name', 'Oops');
    await tap('Continue');
    await wait();
    await tap(/^Cancel, don’t add it/);
    await wait();
    expect(Object.keys(businesses())).toEqual(['main']);
  });

  test('deleting one asks first and removes everything in it', async () => {
    seed();
    store.set('users/ana/businesses/b2', { settings: { shop: 'Stall' }, onboarded: true });
    store.set('users/ana/businesses/b2/recipes/r', { name: 'x' });
    await openApp('/settings');
    await tap('Delete');
    await tap('Keep it');
    expect(Object.keys(businesses())).toHaveLength(2);
    await tap('Delete');
    await tap('Delete it');
    await wait();
    expect(Object.keys(businesses())).toHaveLength(1);
  });
});

describe('deleting the account', () => {
  test('needs a clear yes, then removes all data and the sign-in', async () => {
    seed();
    store.set('users/ana', { theme: 'light' });
    await openApp('/delete-account');
    await tap('Delete my account');
    expect(store.size()).toBeGreaterThan(0);
    await turnOn('I understand that everything will be deleted');
    await tap('Delete my account');
    await wait(3000);
    expect(authState.user).toBeNull();
    expect(store.size()).toBe(0);
  });

  test('closing the Google sheet stops it', async () => {
    seed();
    await openApp('/delete-account');
    await turnOn('I understand that everything will be deleted');
    google.next = 'cancel';
    await tap('Delete my account');
    await wait();
    expect(store.get(BIZ)).toBeDefined();
    expect(authState.user).not.toBeNull();
  });
});

test('a refused save is reported and never closes the app', async () => {
  seed();
  await openApp('/recipe/flan');
  faults.writes = new Error('permission-denied');
  await type('Product name', 'New name');
  await wait();
  expect(recordError).toHaveBeenCalledWith(expect.anything(), faults.writes, 'write failed');
  expect(screen.getByDisplayValue('New name')).toBeOnTheScreen();
});
