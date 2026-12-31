/** Opens the whole app at a screen, as a signed-in seller, and gives short names for what a person does. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router, type Href } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { exampleBook } from '@/core/seed';
import type { Settings } from '@/core/types';

import { ANA, authState } from './fake-auth';
import { store } from './fake-firestore';

export const BIZ = 'users/ana/businesses/main';

/** Saves the example shop, or an empty one, as if Ana had set it up before. */
export function seed({ examples = true, settings = {} }: { examples?: boolean; settings?: Partial<Settings> } = {}) {
  const book = exampleBook(1);
  store.set(BIZ, { settings: { ...book.settings, salesKnown: true, shop: 'Ana’s Kitchen', ...settings }, onboarded: true });
  if (!examples) return;
  for (const kind of ['ingredients', 'recipes', 'combos'] as const) {
    for (const { id, ...rest } of book[kind]) store.set(`${BIZ}/${kind}/${id}`, JSON.parse(JSON.stringify(rest)));
  }
}

/** Makes an example recipe the seller's own, as if they had typed it. */
export function own(id: string) {
  const { ex: _ex, ...rest } = store.get(`${BIZ}/recipes/${id}`);
  store.set(`${BIZ}/recipes/${id}`, rest);
}

export async function openApp(url = '/', { signedIn = true } = {}) {
  authState.reset(signedIn ? ANA : null);
  await renderRouter('./src/app', { initialUrl: '/' });
  await wait(50);
  if (url === '/') return;
  // Opened from Home, so there is a page to go back to.
  await go(url);
}

/** Goes to a page from wherever the app is. */
export async function go(url: string) {
  await act(async () => router.push(url as Href));
  await wait(50);
}

/** Lets timers, saves and screen changes finish. */
export const wait = (ms = 700) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

/** The newest match, because screens underneath stay mounted. */
const last = <V,>(found: V[]): V => found[found.length - 1];

export async function tap(name: string | RegExp) {
  await fireEvent.press(last(screen.getAllByRole('button', { name })));
  await wait(50);
}
export async function pick(name: string | RegExp) {
  await fireEvent.press(last(screen.getAllByRole('radio', { name })));
  await wait(50);
}
/** The phone's own back gesture or button. */
export async function goBack() {
  await act(async () => router.back());
  await wait();
}
export async function turnOn(label: string | RegExp, on = true) {
  await fireEvent(field(label), 'valueChange', on);
  await wait(50);
}
export async function type(label: string | RegExp, text: string) {
  const field = last(screen.getAllByLabelText(label));
  await fireEvent.changeText(field, text);
}
export const field = (label: string | RegExp) => last(screen.getAllByLabelText(label));

/** Answers the next system question (Alert) by pressing the button with this name. */
export function answerAlerts(button: string) {
  const spy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    buttons?.find((b) => b.text === button)?.onPress?.();
  });
  return spy;
}

export { screen, store };
