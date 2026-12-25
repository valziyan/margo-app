import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const rules = readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8');
let env;

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-margo', firestore: { rules } });
});
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());

const ana = () => env.authenticatedContext('ana').firestore();
const ben = () => env.authenticatedContext('ben').firestore();
const guest = () => env.unauthenticatedContext().firestore();

const ingredient = { name: 'Ground pork', kind: 'ing', price: 320, qty: 1, unit: 'kg', yield: 100 };
const recipe = { name: 'Siomai', servings: 10, unitName: 'pack', lines: [], packs: [], mode: 'margin', modeVal: 50, price: 150 };
const combo = { name: 'Merienda set', items: [], extras: [], price: 250 };

describe('account', () => {
  it('lets a person save their open business and Appearance choice', async () => {
    await assertSucceeds(setDoc(doc(ana(), 'users/ana'), { activeBusiness: 'main', theme: 'dark' }));
    await assertSucceeds(getDoc(doc(ana(), 'users/ana')));
  });

  it('blocks other people and signed-out visitors', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/ana'), { theme: 'light' }));
    await assertFails(getDoc(doc(ben(), 'users/ana')));
    await assertFails(setDoc(doc(ben(), 'users/ana'), { theme: 'dark' }));
    await assertFails(getDoc(doc(guest(), 'users/ana')));
  });

  it('refuses unknown fields and themes', async () => {
    await assertFails(setDoc(doc(ana(), 'users/ana'), { plan: 'pro' }));
    await assertFails(setDoc(doc(ana(), 'users/ana'), { theme: 'pink' }));
  });
});

describe('businesses', () => {
  it('lets a person keep several businesses', async () => {
    await assertSucceeds(setDoc(doc(ana(), 'users/ana/businesses/main'), { onboarded: true, settings: { shop: 'Home baking' } }));
    await assertSucceeds(setDoc(doc(ana(), 'users/ana/businesses/b2'), { onboarded: false, settings: { shop: 'Market stall' } }));
    await assertSucceeds(getDoc(doc(ana(), 'users/ana/businesses/b2')));
    await assertSucceeds(deleteDoc(doc(ana(), 'users/ana/businesses/b2')));
  });

  it('blocks other people from a business', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/ana/businesses/main'), { onboarded: true }));
    await assertFails(getDoc(doc(ben(), 'users/ana/businesses/main')));
    await assertFails(setDoc(doc(ben(), 'users/ana/businesses/main'), { onboarded: false }));
    await assertFails(getDoc(doc(ben(), 'users/ana/businesses/main/recipes/x')));
  });

  it('checks the currency and the gas and wages reminder', async () => {
    const ref = doc(ana(), 'users/ana/businesses/main');
    await assertSucceeds(setDoc(ref, { settings: { currency: 'USD', ratesChecked: true } }));
    await assertSucceeds(setDoc(ref, { settings: { currency: 'PHP', ratesChecked: false } }));
    await assertSucceeds(setDoc(ref, { settings: { ratesChecked: true } }, { merge: true }));
    await assertFails(setDoc(ref, { settings: { ratesChecked: 'yes' } }));
    await assertFails(setDoc(ref, { settings: { currency: 5 } }));
    await assertFails(setDoc(ref, { settings: 'none' }));
  });

  it('refuses unknown business fields', async () => {
    await assertFails(setDoc(doc(ana(), 'users/ana/businesses/main'), { plan: 'pro' }));
    await assertFails(setDoc(doc(ana(), 'users/ana/businesses/main'), { onboarded: 'yes' }));
  });

  it('no longer accepts items outside a business', async () => {
    await assertFails(setDoc(doc(ana(), 'users/ana/recipes/siomai'), recipe));
  });
});

describe('ingredients', () => {
  it('accepts a valid ingredient from the owner', async () => {
    await assertSucceeds(setDoc(doc(ana(), 'users/ana/businesses/main/ingredients/pork'), ingredient));
  });

  it('refuses another person', async () => {
    await assertFails(setDoc(doc(ben(), 'users/ana/businesses/main/ingredients/pork'), ingredient));
  });

  it('refuses a bad unit, negative price or yield over 100', async () => {
    const ref = doc(ana(), 'users/ana/businesses/main/ingredients/pork');
    await assertFails(setDoc(ref, { ...ingredient, unit: 'bucket' }));
    await assertFails(setDoc(ref, { ...ingredient, price: -1 }));
    await assertFails(setDoc(ref, { ...ingredient, yield: 120 }));
  });

  it('lets the owner update and delete', async () => {
    const ref = doc(ana(), 'users/ana/businesses/main/ingredients/pork');
    await assertSucceeds(setDoc(ref, ingredient));
    await assertSucceeds(updateDoc(ref, { price: 340 }));
    await assertSucceeds(deleteDoc(ref));
  });
});

describe('recipes and combos', () => {
  it('accepts valid ones from the owner', async () => {
    await assertSucceeds(setDoc(doc(ana(), 'users/ana/businesses/main/recipes/siomai'), recipe));
    await assertSucceeds(setDoc(doc(ana(), 'users/ana/businesses/main/combos/cb1'), combo));
  });

  it('accepts cooking steps, up to 50', async () => {
    const ref = doc(ana(), 'users/ana/businesses/main/recipes/siomai');
    await assertSucceeds(setDoc(ref, { ...recipe, steps: [{ text: 'Chop' }, { text: 'Steam', min: 20, stove: true }] }));
    await assertFails(setDoc(ref, { ...recipe, steps: Array.from({ length: 51 }, (_, i) => ({ text: `Step ${i + 1}` })) }));
    await assertFails(setDoc(ref, { ...recipe, steps: 'Chop then steam' }));
  });

  it('refuses zero servings and a bad pricing mode', async () => {
    const ref = doc(ana(), 'users/ana/businesses/main/recipes/siomai');
    await assertFails(setDoc(ref, { ...recipe, servings: 0 }));
    await assertFails(setDoc(ref, { ...recipe, mode: 'guess' }));
  });

  it('refuses another person reading them', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/ana/businesses/main/recipes/siomai'), recipe));
    await assertFails(getDoc(doc(ben(), 'users/ana/businesses/main/recipes/siomai')));
  });
});

describe('everything else', () => {
  it('is closed', async () => {
    await assertFails(setDoc(doc(ana(), 'public/x'), { a: 1 }));
    await assertFails(getDoc(doc(ana(), 'public/x')));
  });
});
