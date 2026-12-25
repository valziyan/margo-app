import { writeBatch } from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';

export type Batch = ReturnType<typeof writeBatch>;

/**
 * Commits writes in batches of up to 450 (Firestore allows 500). Phones apply them to the offline cache
 * at once; the promise resolves only when the server confirms, so don't await it in screens.
 */
export function commitInChunks(writes: ((b: Batch) => void)[]): Promise<unknown> {
  const done: Promise<void>[] = [];
  for (let i = 0; i < writes.length; i += 450) {
    const batch = writeBatch(db);
    writes.slice(i, i + 450).forEach((w) => w(batch));
    done.push(batch.commit());
  }
  return Promise.all(done);
}
