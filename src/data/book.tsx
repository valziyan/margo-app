/**
 * One business's data, live from Firestore: users/{uid}/businesses/{bid} and its
 * ingredients, recipes and combos (see account.tsx for the whole layout).
 *
 * Reads come from listeners, which serve the offline cache first. Writes are not awaited:
 * Firestore applies them to the cache at once and syncs when the phone is online.
 */
import {
  collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc,
} from '@react-native-firebase/firestore';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_SETTINGS, exampleBook } from '@/core/seed';
import type { Book, Combo, Ingredient, Recipe, Settings } from '@/core/types';
import { commitInChunks, type Batch } from '@/data/batch';
import { db } from '@/lib/firebase';
import { reportError } from '@/lib/report';

type Kind = 'ingredients' | 'recipes' | 'combos';

interface BookState {
  book: Book;
  /** False until the first snapshot (from cache or server) arrives. */
  ready: boolean;
  onboarded: boolean;
  /** True while some writes have not reached the server yet. */
  pending: boolean;
  saveSettings(patch: Partial<Settings>): void;
  /** Saves the welcome answers and marks onboarding done in one write. */
  finishOnboarding(patch: Partial<Settings>, withExamples: boolean): void;
  /** Rewrites every item, e.g. after converting to another currency, or to undo that. */
  replaceBook(next: Book): void;
  saveIngredient(i: Ingredient): void;
  saveRecipe(r: Recipe): void;
  saveCombo(c: Combo): void;
  remove(kind: Kind, id: string): void;
}

const BookContext = createContext<BookState | null>(null);

/** Firestore refuses undefined values, and the id lives in the path, not the document. */
function clean<T extends { id: string }>(item: T) {
  const { id: _id, ...rest } = item;
  return JSON.parse(JSON.stringify(rest)) as Omit<T, 'id'>;
}

const report = (e: unknown) => reportError('write failed', e);

export function BookProvider({ uid, businessId, children }: { uid: string; businessId: string; children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [onboarded, setOnboarded] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [combos, setCombos] = useState<Combo[]>([]);
  const [loaded, setLoaded] = useState({ user: false, ingredients: false, recipes: false, combos: false });
  const [pendingFlags, setPendingFlags] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const userRef = doc(db, 'users', uid, 'businesses', businessId);
    const mark = (k: keyof typeof loaded) => setLoaded((l) => (l[k] ? l : { ...l, [k]: true }));
    const pend = (k: string, v: boolean) => setPendingFlags((p) => (p[k] === v ? p : { ...p, [k]: v }));

    const unsubs = [
      onSnapshot(userRef, { includeMetadataChanges: true }, (snap) => {
        const d = snap.data();
        setSettings({ ...DEFAULT_SETTINGS, ...(d?.settings ?? {}) });
        setOnboarded(!!d?.onboarded);
        pend('user', snap.metadata.hasPendingWrites);
        mark('user');
      }),
      ...(
        [
          ['ingredients', setIngredients],
          ['recipes', setRecipes],
          ['combos', setCombos],
        ] as const
      ).map(([kind, set]) =>
        onSnapshot(collection(userRef, kind), { includeMetadataChanges: true }, (snap) => {
          // Each setter takes its own item type; the documents match it by the security rules.
          (set as (v: unknown[]) => void)(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          pend(kind, snap.metadata.hasPendingWrites);
          mark(kind);
        }),
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid, businessId]);

  const value = useMemo<BookState>(() => {
    const userRef = doc(db, 'users', uid, 'businesses', businessId);
    const put = (kind: Kind, item: Ingredient | Recipe | Combo) =>
      setDoc(doc(userRef, kind, item.id), { ...clean(item), updatedAt: serverTimestamp() }).catch(report);
    return {
      book: { settings, ingredients, recipes, combos },
      ready: Object.values(loaded).every(Boolean),
      onboarded,
      pending: Object.values(pendingFlags).some(Boolean),
      saveSettings(patch) {
        // Only the changed fields, so two quick edits never overwrite each other.
        setDoc(userRef, { settings: JSON.parse(JSON.stringify(patch)), updatedAt: serverTimestamp() }, { merge: true }).catch(report);
      },
      finishOnboarding(patch, withExamples) {
        const next = JSON.parse(JSON.stringify({ ...settings, ...patch })) as Settings;
        const writes: ((b: Batch) => void)[] = [
          (b) => b.set(userRef, { settings: next, onboarded: true, updatedAt: serverTimestamp() }, { merge: true }),
        ];
        if (withExamples) {
          const ex = exampleBook(Date.now(), next.currency);
          ex.recipes.forEach((r) => { r.modeVal = next.targetMargin; });
          // Ingredients copied from another business keep their own prices: don't overwrite them.
          const have = { ingredients: ingredients, recipes: recipes, combos: combos };
          for (const [kind, items] of [['ingredients', ex.ingredients], ['recipes', ex.recipes], ['combos', ex.combos]] as const) {
            const taken = new Set(have[kind].map((x) => x.id));
            for (const item of items) if (!taken.has(item.id)) writes.push((b) => b.set(doc(userRef, kind, item.id), clean(item)));
          }
        }
        commitInChunks(writes).catch(report);
      },
      replaceBook(next) {
        commitInChunks([
          (b) => b.set(userRef, { settings: JSON.parse(JSON.stringify(next.settings)), updatedAt: serverTimestamp() }, { merge: true }),
          ...(['ingredients', 'recipes', 'combos'] as const).flatMap((kind) =>
            next[kind].map((item) => (b: Batch) => {
              b.set(doc(userRef, kind, item.id), { ...clean(item), updatedAt: serverTimestamp() });
            }),
          ),
        ]).catch(report);
      },
      saveIngredient: (i) => put('ingredients', i),
      saveRecipe: (r) => put('recipes', r),
      saveCombo: (c) => put('combos', c),
      remove(kind, id) {
        deleteDoc(doc(userRef, kind, id)).catch(report);
      },
    };
  }, [uid, businessId, settings, ingredients, recipes, combos, loaded, onboarded, pendingFlags]);

  return <BookContext value={value}>{children}</BookContext>;
}

export function useBook(): BookState {
  const v = use(BookContext);
  if (!v) throw new Error('useBook must be used inside BookProvider');
  return v;
}

/** Short random id for new items. */
export const newId = () => Math.random().toString(36).slice(2, 10);
