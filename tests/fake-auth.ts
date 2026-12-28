/** An in-memory Firebase Auth and Google sign-in, with the parts Margo uses. */
interface FakeUser { uid: string; email: string; isAnonymous: boolean; providerData: { providerId: string }[] }

export const ANA: FakeUser = { uid: 'ana', email: 'ana@example.com', isAnonymous: false, providerData: [{ providerId: 'google.com' }] };

export const GUEST: FakeUser = { uid: 'guest', email: '', isAnonymous: true, providerData: [] };

const watchers = new Set<(u: FakeUser | null) => void>();
const auth = { currentUser: null as FakeUser | null };
const become = (u: FakeUser | null) => {
  auth.currentUser = u;
  [...watchers].forEach((w) => w(u));
};
/** What the Google sheet does next: pick an account, close it, or fail. */
export const google = { next: 'ok' as 'ok' | 'cancel' | 'fail',
  /** The Google account already uses Margo, so a guest can't be linked to it. */
  taken: false };

export const authState = {
  get user() { return auth.currentUser; },
  reset(u: FakeUser | null) { watchers.clear(); auth.currentUser = u; google.next = 'ok'; google.taken = false; },
};

export const authModule = {
  getAuth: () => auth,
  connectAuthEmulator: () => {},
  onAuthStateChanged: (_: unknown, cb: (u: FakeUser | null) => void) => {
    watchers.add(cb);
    Promise.resolve().then(() => watchers.has(cb) && cb(auth.currentUser));
    return () => watchers.delete(cb);
  },
  GoogleAuthProvider: { credential: (t: string) => t },
  AppleAuthProvider: { credential: (t: string) => t },
  signInWithCredential: async () => become(ANA),
  signInAnonymously: async () => become(GUEST),
  // Like the real one, this keeps the uid and tells no watcher.
  linkWithCredential: async (u: FakeUser) => {
    if (google.taken) throw Object.assign(new Error('taken'), { code: 'auth/credential-already-in-use' });
    auth.currentUser = { ...ANA, uid: u.uid };
  },
  reauthenticateWithCredential: async () => {},
  revokeToken: async () => {},
  deleteUser: async () => become(null),
  signOut: async () => become(null),
};

export const googleModule = {
  GoogleSignin: {
    configure: () => {},
    hasPlayServices: async () => true,
    signIn: async () => {
      if (google.next === 'fail') throw new Error('No connection');
      return google.next === 'cancel' ? { type: 'cancelled' } : { type: 'success', data: { idToken: 'token' } };
    },
    signOut: async () => {},
  },
  isSuccessResponse: (r: { type: string }) => r.type === 'success',
};
