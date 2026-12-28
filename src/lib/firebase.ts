/**
 * Firebase on the phone: native SDKs through React Native Firebase.
 * Firestore keeps an offline disk cache and queues writes by default, so the app works at the market
 * with no signal and syncs later. Security rules (firebase/firestore.rules) do the permission checks.
 */
import { AppleAuthProvider, GoogleAuthProvider, connectAuthEmulator, deleteUser, getAuth, linkWithCredential, onAuthStateChanged, reauthenticateWithCredential, revokeToken, signInAnonymously, signInWithCredential, signOut as fbSignOut, type User } from '@react-native-firebase/auth';
import { connectFirestoreEmulator, getFirestore } from '@react-native-firebase/firestore';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

export const auth = getAuth();
export const db = getFirestore();

// Local emulators for development: set EXPO_PUBLIC_USE_EMULATOR=1 and run `npm run emulators`.
export const usingEmulator = process.env.EXPO_PUBLIC_USE_EMULATOR === '1';
if (usingEmulator) {
  const host = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`);
  connectFirestoreEmulator(db, host, 8080);
}

GoogleSignin.configure({
  // The "Web client" OAuth ID from Firebase console > Authentication > Google.
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

export type { User };

export type Provider = 'google' | 'apple';

const watchers = new Set<(u: User | null) => void>();

/** Calls back when someone signs in or out, and when a guest gets an account. */
export function watchUser(cb: (u: User | null) => void) {
  watchers.add(cb);
  const stop = onAuthStateChanged(auth, cb);
  return () => {
    watchers.delete(cb);
    stop();
  };
}

export const currentUid = () => auth.currentUser?.uid;

/** Lets someone use Margo without an account. Needs Anonymous sign-in turned on in Firebase. */
export async function startAsGuest() {
  await signInAnonymously(auth);
}

/** Null when the person closes the Google sheet. */
async function googleCredential() {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) return null;
  const token = res.data.idToken;
  if (!token) throw new Error('Google did not return an ID token. Check EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.');
  return GoogleAuthProvider.credential(token);
}

/** Null when the person cancels. */
async function appleCredential() {
  const raw = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  try {
    const cred = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    if (!cred.identityToken) throw new Error('Apple did not return an identity token.');
    return { credential: AppleAuthProvider.credential(cred.identityToken, raw), code: cred.authorizationCode };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return null;
    throw e;
  }
}

const credentialFrom = async (provider: Provider) =>
  provider === 'google' ? googleCredential() : ((await appleCredential())?.credential ?? null);

/** Returns false when the person cancels. */
export async function signInWith(provider: Provider): Promise<boolean> {
  const credential = await credentialFrom(provider);
  if (!credential) return false;
  await signInWithCredential(auth, credential);
  return true;
}

/** Turns a guest into a signed-in person with the same data. 'taken' means that account already uses Margo. */
export async function linkGuest(provider: Provider): Promise<'linked' | 'cancelled' | 'taken'> {
  const guest = auth.currentUser;
  const credential = guest ? await credentialFrom(provider) : null;
  if (!guest || !credential) return 'cancelled';
  try {
    await linkWithCredential(guest, credential);
  } catch (e) {
    const { code } = e as { code?: string };
    if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') return 'taken';
    throw e;
  }
  // Firebase tells nobody about this, because the user stays the same.
  watchers.forEach((cb) => cb(auth.currentUser));
  return 'linked';
}

export const appleSignInAvailable = () => Platform.OS === 'ios' && AppleAuthentication.isAvailableAsync();

/**
 * Asks the person to sign in again, which Firebase requires before deleting an account.
 * Returns false when they cancel. For Apple it also revokes Margo's access, as Apple asks.
 */
export async function confirmIdentity(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  // A guest has nothing to sign in with.
  if (user.isAnonymous) return true;
  if (user.providerData.some((p) => p?.providerId === 'apple.com')) {
    const apple = await appleCredential();
    if (!apple) return false;
    await reauthenticateWithCredential(user, apple.credential);
    if (apple.code) await revokeToken(auth, apple.code);
    return true;
  }
  const credential = await googleCredential();
  if (!credential) return false;
  await reauthenticateWithCredential(user, credential);
  return true;
}

/** Deletes the sign-in itself. Delete the person's data first: the rules need them signed in. */
export async function deleteSignIn() {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await deleteUser(user);
  } catch (e) {
    // Firebase wants a recent sign-in, which a guest can't give. Their data is gone, so leave the empty user.
    if (!user.isAnonymous) throw e;
    await fbSignOut(auth);
  }
}

export async function signOut() {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Not signed in with Google.
  }
  await fbSignOut(auth);
}
