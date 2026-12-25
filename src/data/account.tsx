/**
 * The signed-in person's account: their businesses, which one is open, and their Appearance choice.
 *
 * Layout:
 *   users/{uid}                                   activeBusiness, theme
 *   users/{uid}/businesses/{bid}                  settings, onboarded
 *   users/{uid}/businesses/{bid}/ingredients/{id}
 *   users/{uid}/businesses/{bid}/recipes/{id}
 *   users/{uid}/businesses/{bid}/combos/{id}
 *
 * Each business keeps its own costs, ingredients, recipes and combos, so a seller can run
 * "Home baking" and "Market stall" side by side. Writes are not awaited (they work offline).
 */
import {
  collection, doc, getDocs, onSnapshot, serverTimestamp, setDoc,
} from '@react-native-firebase/firestore';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { Alert } from 'react-native';

import { DEFAULT_SETTINGS } from '@/core/seed';
import type { BusinessInfo, Ingredient, Settings, ThemeChoice } from '@/core/types';
import { startingRates } from '@/core/currency';
import { commitInChunks, type Batch } from '@/data/batch';
import { applyTheme } from '@/lib/appearance';
import { confirmIdentity, db, deleteSignIn } from '@/lib/firebase';
import { reportError } from '@/lib/report';

export const FIRST_BUSINESS_ID = 'main';
const KINDS = ['ingredients', 'recipes', 'combos'] as const;

interface AccountState {
  ready: boolean;
  businesses: BusinessInfo[];
  /** The business that is open now. */
  activeId: string;
  theme: ThemeChoice;
  setTheme(t: ThemeChoice): void;
  switchTo(id: string): void;
  /** Creates a business, opens it, and returns its id. It starts at the welcome questions. */
  addBusiness(name: string, opts: { copyIngredients?: Ingredient[]; base: Settings }): string;
  /** Deletes a business and everything in it, and opens another one. */
  deleteBusiness(id: string): Promise<void>;
  /** Asks for sign-in again, then deletes all data and the account. Shows an alert when it fails. */
  deleteAccount(): Promise<void>;
}

const AccountContext = createContext<AccountState | null>(null);
const report = (e: unknown) => reportError('write failed', e);
const newId = () => 'b' + Math.random().toString(36).slice(2, 10);

/** Deletes everything this person saved. Waits for the server, so it needs a connection. */
export async function deleteAllData(uid: string) {
  const userRef = doc(db, 'users', uid);
  const list = await getDocs(collection(userRef, 'businesses'));
  const writes: ((b: Batch) => void)[] = [];
  for (const biz of list.docs) {
    const snaps = await Promise.all(KINDS.map((kind) => getDocs(collection(biz.ref, kind))));
    snaps.forEach((snap) => snap.docs.forEach((d) => writes.push((b) => b.delete(d.ref))));
    writes.push((b) => b.delete(biz.ref));
  }
  writes.push((b) => b.delete(userRef));
  await commitInChunks(writes);
}

export function AccountProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [userLoaded, setUserLoaded] = useState(false);
  const [listLoaded, setListLoaded] = useState(false);
  const [activeBusiness, setActiveBusiness] = useState<string | undefined>();
  const [theme, setThemeState] = useState<ThemeChoice>('light');
  /** While the account is being deleted, don't create a first business in its place. */
  const [deleting, setDeleting] = useState(false);
  const [businesses, setBusinesses] = useState<BusinessInfo[]>([]);

  useEffect(() => {
    const userRef = doc(db, 'users', uid);
    const unsubs = [
      onSnapshot(userRef, (snap) => {
        const d = snap.data();
        setActiveBusiness(d?.activeBusiness);
        setThemeState(d?.theme ?? 'light');
        setUserLoaded(true);
      }),
      onSnapshot(collection(userRef, 'businesses'), (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return { id: d.id, name: String(data.settings?.shop ?? '').trim(), onboarded: !!data.onboarded, createdAt: data.createdAt?.toMillis?.() ?? 0 };
        });
        list.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        setBusinesses(list.map(({ createdAt: _c, ...b }, i) => ({ ...b, name: b.name || `Business ${i + 1}` })));
        setListLoaded(true);
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [uid]);

  // A new account gets its first business automatically.
  useEffect(() => {
    if (!listLoaded || businesses.length || deleting) return;
    setDoc(doc(db, 'users', uid, 'businesses', FIRST_BUSINESS_ID), {
      settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), onboarded: false, createdAt: serverTimestamp(),
    }, { merge: true }).catch(report);
  }, [uid, listLoaded, businesses.length, deleting]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  // Back to light after sign-out.
  useEffect(() => () => applyTheme('light'), []);

  const value = useMemo<AccountState>(() => {
    const userRef = doc(db, 'users', uid);
    const activeId = businesses.some((b) => b.id === activeBusiness) ? activeBusiness! : (businesses[0]?.id ?? FIRST_BUSINESS_ID);
    const setUser = (patch: Record<string, unknown>) =>
      setDoc(userRef, { ...patch, updatedAt: serverTimestamp() }, { merge: true }).catch(report);
    return {
      ready: userLoaded && listLoaded && businesses.length > 0,
      businesses,
      activeId,
      theme,
      setTheme: (t) => setUser({ theme: t }),
      switchTo: (id) => setUser({ activeBusiness: id }),
      addBusiness(name, { copyIngredients, base }) {
        const id = newId();
        const bizRef = doc(userRef, 'businesses', id);
        // Same currency and rates as a starting point; the welcome questions let them change it.
        const settings = { ...JSON.parse(JSON.stringify(base)), shop: name.trim(), costs: startingRates(base.currency, DEFAULT_SETTINGS).costs, channels: DEFAULT_SETTINGS.channels, ratesChecked: false };
        // Copies the list already on the phone, so it works offline. Batches hold up to 500 writes,
        // so a long list goes in several. Writes are queued, not awaited.
        const writes: ((b: Batch) => void)[] = [
          (b) => b.set(bizRef, { settings, onboarded: false, createdAt: serverTimestamp() }),
          ...(copyIngredients ?? []).map((ing) => (b: Batch) => {
            const { id: ingId, ex: _ex, ...rest } = ing;
            b.set(doc(bizRef, 'ingredients', ingId), JSON.parse(JSON.stringify(rest)));
          }),
          (b) => b.set(userRef, { activeBusiness: id, updatedAt: serverTimestamp() }, { merge: true }),
        ];
        commitInChunks(writes).catch(report);
        return id;
      },
      async deleteAccount() {
        try {
          if (!(await confirmIdentity())) return;
          setDeleting(true);
          await deleteAllData(uid);
          await deleteSignIn();
        } catch (e) {
          reportError('account deletion failed', e);
          setDeleting(false);
          Alert.alert('Your account was not deleted', 'Check your connection and try again. Some of your data may already be gone.');
        }
      },
      async deleteBusiness(id) {
        const others = businesses.filter((b) => b.id !== id);
        if (!others.length) return;
        const bizRef = doc(userRef, 'businesses', id);
        if (activeId === id) setUser({ activeBusiness: others[0].id });
        // Firestore does not delete subcollections with their parent, so remove each item.
        // Reading the lists is the only wait; the deletes are all queued at once, so they
        // finish together when the phone is back online.
        const snaps = await Promise.all(KINDS.map((kind) => getDocs(collection(bizRef, kind))));
        commitInChunks([
          ...snaps.flatMap((snap) => snap.docs.map((d) => (b: Batch) => b.delete(d.ref))),
          (b) => b.delete(bizRef),
        ]).catch(report);
      },
    };
  }, [uid, businesses, activeBusiness, theme, userLoaded, listLoaded]);

  return <AccountContext value={value}>{children}</AccountContext>;
}

export function useAccount(): AccountState {
  const v = use(AccountContext);
  if (!v) throw new Error('useAccount must be used inside AccountProvider');
  return v;
}
