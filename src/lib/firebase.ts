/**
 * Firebase on the phone: native SDKs through React Native Firebase.
 * Firestore keeps an offline disk cache and queues writes by default, so the app works at the market
 * with no signal and syncs later. Security rules (firebase/firestore.rules) do the permission checks.
 */
import { AppleAuthProvider, GoogleAuthProvider, connectAuthEmulator, deleteUser, getAuth, onAuthStateChanged, reauthenticateWithCredential, revokeToken, signInAnonymously, signInWithCredential, signOut as fbSignOut, type User } from '@react-native-firebase/auth';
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

export function watchUser(cb: (u: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

/** Signs in without Google, so automated tests can use the app. Works only on the local emulators. */
export async function signInForTests(): Promise<boolean> {
  if (!usingEmulator) return false;
  await signInAnonymously(auth);
  return true;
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

/** Returns false when the person closes the Google sheet. */
export async function signInWithGoogle(): Promise<boolean> {
  const credential = await googleCredential();
  if (!credential) return false;
  await signInWithCredential(auth, credential);
  return true;
}

export const appleSignInAvailable = () => Platform.OS === 'ios' && AppleAuthentication.isAvailableAsync();

/** Returns false when the person cancels. */
export async function signInWithApple(): Promise<boolean> {
  const apple = await appleCredential();
  if (!apple) return false;
  await signInWithCredential(auth, apple.credential);
  return true;
}

/**
 * Asks the person to sign in again, which Firebase requires before deleting an account.
 * Returns false when they cancel. For Apple it also revokes Margo's access, as Apple asks.
 */
export async function confirmIdentity(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  if (usingEmulator && user.isAnonymous) return true;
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
  if (auth.currentUser) await deleteUser(auth.currentUser);
}

export async function signOut() {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Not signed in with Google.
  }
  await fbSignOut(auth);
}
