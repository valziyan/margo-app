/** The most the database takes. The same numbers are in firebase/firestore.rules, and a test compares them. */
export const LIMITS = { amount: 100_000_000, lines: 100, packs: 30, steps: 50, items: 30, extras: 30 } as const;
