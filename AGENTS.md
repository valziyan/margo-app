This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Margo specifics

- Costing math lives in `src/core/` and must stay free of React and Firebase imports. Change it test-first in
  `src/core/costing.test.ts`.
- Phones write to Firestore directly. Any new collection or field needs a matching change in
  `firebase/firestore.rules` and a test in `firebase/rules-tests/rules.test.js`.
- Get every Firestore document and list from `src/data/paths.ts`. Don't pass a document to `doc()`: React Native Firebase throws,
  although its types allow it.
- A refused save is lost, so stop people before it. Limits are in `src/core/limits.ts` and must match `firebase/firestore.rules`
  (a test compares them). Add rows to a list with `AddButton`, which stops at the limit.
- Don't `await` Firestore writes in UI code: they resolve only once the server confirms, which never happens offline.
- Money is shown with `money()` (costs) or `price()` (selling prices) from `src/lib/format.ts`, never by joining a symbol and a number.
  `settings.currency` is an ISO code, one per business.
- Editing screens save through `useAutosave`, so going back never loses typing. One-tap changes offer `useUndo`.
- **Tests**, from fastest to most real. Fix a bug by first writing the test that fails because of it, at the lowest level that can show it.
  1. `npm run test:unit`: math and currencies in `src/core/`.
  2. `npm run test:screens`: the whole app in memory (`tests/screens/`), written as what a person taps and types. `tests/fake-firestore.ts`
     stands in for Firestore. When the real one behaves differently, make the stand-in copy it. It reads `firebase/firestore.rules`
     and fails any test whose save the rules would refuse.
  3. `npm run test:rules`: `firebase/firestore.rules` on the Firestore emulator.
  4. `e2e/flows/`: the release app on an Android emulator with local Firebase, run by GitHub on every pull request. Add a flow only for
     something the levels above can't show, such as native modules, the keyboard, or offline use.
- A recipe has a simple cost (ingredients and packaging, `useBiz: false`) or a full one (gas, labor and bills too). New sellers start
  simple. Switch with `withFullCost()`, and never call what is left after a simple cost "profit".
- People can start without an account (`useIsGuest()`). They are anonymous Firebase users, and `src/data/guest.ts` keeps their work when they sign in.
- UI text is simple English. No Tagalog in the UI.
- Look: Margo palette (navy #010440, blue #034C8C, sky #88C1F2, orange #F2541B, light #F2F2F2) on Upcrew-style shapes: white cards with a drop edge, Fredoka and Nunito. Tokens in `src/constants/theme.ts`.
