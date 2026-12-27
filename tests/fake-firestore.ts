/**
 * An in-memory Firestore with the parts Margo uses. Like the real one it applies writes at once,
 * tells listeners about them, merges maps, and refuses undefined values. It also refuses what
 * firebase/firestore.rules refuses, and tests/setup.ts fails any test where that happens by surprise.
 */
import { refusal } from './rules';

type Data = Record<string, unknown>;
interface Ref { type: 'doc' | 'collection'; path: string; id: string }
type Snap = ReturnType<typeof snapOf>;

const docs = new Map<string, Data>();
const listeners = new Set<() => void>();
/** Set to make every write fail the way a refused or offline write does. */
export const faults = { writes: null as Error | null };
/** Saves the security rules refused in this test. */
export const refused: string[] = [];

const isMap = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

function check(v: unknown, at: string): void {
  if (v === undefined) throw new Error(`Unsupported field value: undefined (at ${at})`);
  if (typeof v === 'number' && Number.isNaN(v)) throw new Error(`NaN saved at ${at}`);
  if (Array.isArray(v)) v.forEach((x, i) => check(x, `${at}[${i}]`));
  else if (isMap(v)) Object.entries(v).forEach(([k, x]) => check(x, `${at}.${k}`));
}

const merge = (a: Data, b: Data): Data =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => {
    const [x, y] = [a[k], b[k]];
    return [k, k in b ? (isMap(x) && isMap(y) ? merge(x, y) : y) : x];
  }));

const refOf = (type: Ref['type'], base: { path?: string }, parts: string[]): Ref => {
  if (parts.some((p) => typeof p !== 'string' || !p)) throw new Error(`Bad path: ${JSON.stringify(parts)}`);
  const path = [base.path, ...parts].filter(Boolean).join('/');
  const segments = path.split('/');
  if ((segments.length % 2 === 0) !== (type === 'doc')) throw new Error(`${path} is not a ${type}`);
  return { type, path, id: segments.at(-1)! };
};

const snapOf = (path: string) => ({
  id: path.split('/').at(-1)!,
  ref: refOf('doc', {}, path.split('/')),
  exists: () => docs.has(path),
  data: () => (docs.has(path) ? structuredClone(docs.get(path)) : undefined),
  metadata: { hasPendingWrites: false },
});
const listOf = (path: string) => {
  const depth = path.split('/').length + 1;
  const found = [...docs.keys()].filter((k) => k.startsWith(`${path}/`) && k.split('/').length === depth).sort();
  return { docs: found.map(snapOf), metadata: { hasPendingWrites: false } };
};

/** Runs the writes together. If the rules refuse one, none of them is kept, as in a real batch. */
function apply(op: () => void, changed: Ref[]): Promise<void> {
  if (faults.writes) return Promise.reject(faults.writes);
  const before = new Map(docs);
  op();
  const why = changed.flatMap(({ path }) => (docs.has(path) ? refusal(path, docs.get(path)!).map((w) => `${path}: ${w}`) : []));
  if (why.length) {
    docs.clear();
    before.forEach((v, k) => docs.set(k, v));
    refused.push(...why);
    return Promise.reject(new Error(`permission-denied: ${why.join('; ')}`));
  }
  [...listeners].forEach((l) => l());
  return Promise.resolve();
}
const put = (ref: Ref, data: Data, opts?: { merge?: boolean }) => {
  check(data, ref.path);
  docs.set(ref.path, structuredClone(opts?.merge ? merge(docs.get(ref.path) ?? {}, data) : data));
};

export const firestoreModule = {
  getFirestore: () => ({ path: '' }),
  connectFirestoreEmulator: () => {},
  doc: (base: { path?: string; type?: string }, ...parts: string[]) => {
    // React Native Firebase 27 really does this, although its types allow it. It closed the app on every save.
    if (base.type === 'doc') throw new TypeError('undefined is not a function (doc() can’t start from a document)');
    return refOf('doc', base, parts);
  },
  collection: (base: { path?: string }, ...parts: string[]) => refOf('collection', base, parts),
  serverTimestamp: () => ({ seconds: 1, nanoseconds: 0 }),
  setDoc: (ref: Ref, data: Data, opts?: { merge?: boolean }) => {
    check(data, ref.path);
    return apply(() => put(ref, data, opts), [ref]);
  },
  deleteDoc: (ref: Ref) => apply(() => docs.delete(ref.path), []),
  getDocs: (ref: Ref) => Promise.resolve(listOf(ref.path)),
  onSnapshot: (ref: Ref, ...rest: unknown[]) => {
    const cb = rest.find((x) => typeof x === 'function') as (s: Snap | ReturnType<typeof listOf>) => void;
    const fire = () => cb(ref.type === 'doc' ? snapOf(ref.path) : listOf(ref.path));
    listeners.add(fire);
    Promise.resolve().then(() => listeners.has(fire) && fire());
    return () => listeners.delete(fire);
  },
  writeBatch: () => {
    const ops: (() => void)[] = [];
    const changed: Ref[] = [];
    return {
      set: (ref: Ref, data: Data, opts?: { merge?: boolean }) => { check(data, ref.path); changed.push(ref); ops.push(() => put(ref, data, opts)); },
      delete: (ref: Ref) => { ops.push(() => docs.delete(ref.path)); },
      commit: () => apply(() => ops.forEach((o) => o()), changed),
    };
  },
};

export const store = {
  reset() { docs.clear(); listeners.clear(); faults.writes = null; refused.length = 0; },
  get: (path: string) => docs.get(path) as any,
  /** Documents directly inside a collection, by id. */
  list: (path: string): Record<string, any> => Object.fromEntries(listOf(path).docs.map((d) => [d.id, d.data()])),
  set: (path: string, data: Data) => { docs.set(path, structuredClone(data)); },
  size: () => docs.size,
};
