/**
 * Where everything is kept in Firestore. Always build a document from here: React Native Firebase's
 * doc() can't start from another document (it throws, although its types allow it).
 */
import { collection, doc } from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';

export type Kind = 'ingredients' | 'recipes' | 'combos';
export const KINDS: readonly Kind[] = ['ingredients', 'recipes', 'combos'];

export const userDoc = (uid: string) => doc(db, 'users', uid);
export const businessList = (uid: string) => collection(db, 'users', uid, 'businesses');
export const businessDoc = (uid: string, bid: string) => doc(db, 'users', uid, 'businesses', bid);
export const itemList = (uid: string, bid: string, kind: Kind) => collection(db, 'users', uid, 'businesses', bid, kind);
export const itemDoc = (uid: string, bid: string, kind: Kind, id: string) => doc(db, 'users', uid, 'businesses', bid, kind, id);
