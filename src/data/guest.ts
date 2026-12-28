/**
 * Someone trying Margo without an account is signed in anonymously, so their data already follows the
 * normal paths and rules. Signing in turns that same user into a real one. When their Google or Apple
 * account already uses Margo, their products are copied into it as another business instead.
 */
import { getDocs, serverTimestamp } from '@react-native-firebase/firestore';
import { Alert } from 'react-native';

import { commitInChunks, type Batch } from '@/data/batch';
import { businessDoc, businessList, itemDoc, itemList, KINDS, userDoc } from '@/data/paths';
import { currentUid, linkGuest, signInWith, type Provider } from '@/lib/firebase';
import { reportError } from '@/lib/report';

type Doc = Record<string, unknown>;
interface GuestBusiness { data: Doc; items: { kind: (typeof KINDS)[number]; id: string; data: Doc }[] }

/** The guest's businesses that hold their own work. Edited examples count: only saves in the app add updatedAt. */
export async function readGuest(uid: string): Promise<GuestBusiness[]> {
  const list = await getDocs(businessList(uid));
  const all = await Promise.all(list.docs.map(async (biz) => {
    const snaps = await Promise.all(KINDS.map((kind) => getDocs(itemList(uid, biz.id, kind))));
    const items = snaps.flatMap((snap, i) => snap.docs.map((d) => ({ kind: KINDS[i], id: d.id, data: d.data() as Doc })));
    return { data: biz.data() as Doc, items };
  }));
  return all.filter((b) => b.items.some((i) => !i.data.ex || i.data.updatedAt));
}

/** Adds the guest's businesses to the signed-in account and opens the first. Queued, so not awaited by screens. */
function addTo(uid: string, businesses: GuestBusiness[]) {
  const writes: ((b: Batch) => void)[] = [];
  businesses.forEach(({ data, items }, n) => {
    const id = 'b' + Math.random().toString(36).slice(2, 10);
    writes.push((b) => b.set(businessDoc(uid, id), { settings: data.settings, onboarded: true, createdAt: serverTimestamp() }));
    items.forEach((i) => writes.push((b) => b.set(itemDoc(uid, id, i.kind, i.id), i.data)));
    if (!n) writes.push((b) => b.set(userDoc(uid), { activeBusiness: id, updatedAt: serverTimestamp() }, { merge: true }));
  });
  commitInChunks(writes).catch((e) => reportError('guest copy failed', e));
}

const askToMove = () =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      'You already have a Margo account',
      'Margo will open it and add what you made here as another business.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Open my account', onPress: () => resolve(true) },
      ],
      { cancelable: false },
    ),
  );

/** Signs a guest in and keeps their products. Does nothing when they cancel. */
export async function keepGuestWork(provider: Provider) {
  if ((await linkGuest(provider)) !== 'taken') return;
  const guest = currentUid();
  if (!guest || !(await askToMove())) return;
  const work = await readGuest(guest);
  if (!(await signInWith(provider))) return;
  const uid = currentUid();
  if (uid && uid !== guest) addTo(uid, work);
}
