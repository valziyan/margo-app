# Margo

Food costing app for small food sellers: work out what each product really costs (ingredients, packaging,
gas, labor and business bills) and get a price that makes a profit.

Built with **Expo (React Native) + Firebase**, the same architecture as Upcrew:

| Part | What it does |
| --- | --- |
| Expo SDK 58, Expo Router | The app. Native tabs, typed routes. Built with EAS. |
| Firebase Auth | Google and Apple sign-in (email link later). |
| Firestore (asia-southeast1) | Phones read and write directly with the native SDK. Offline cache and queued writes are on by default, so the app works at the market with no signal. |
| Security rules | The permission check: each person can only touch `users/{their uid}/…`. Tested on the emulator in CI. |
| Cloud Functions | None yet. Only for things a phone can't be trusted with (e.g. RevenueCat webhooks later). |

## Code map

- `src/core/` – costing math, types and example data. Pure TypeScript, no React or Firebase, unit tested
  (`src/core/costing.test.ts`). Ported from the web prototype; the tests check the same numbers.
- `src/core/currency.ts` – the currencies Margo supports, starting amounts for each, and converting a business to another one.
- `src/data/` – auth state and the Firestore data layer (`BookProvider` / `useBook`).
- `src/lib/firebase.ts` – Firebase setup and sign-in.
- `src/app/` – screens (Expo Router). `sign-in`, `(app)/welcome`, tabs `Home`, `Recipes`, `Ingredients`, `Settings`,
  plus `recipe/[id]`, `combo/[id]`, the settings pages (`costs`, `pricing`, `currency`, `channels`, `delete-account`)
  and the `ingredient/[id]`, `cost/[id]` and `channel/[id]` sheets.
- `firebase/firestore.rules` and `firebase/rules-tests/` – rules and their emulator tests.

### Data layout

```
users/{uid}                                     activeBusiness, theme
users/{uid}/businesses/{bid}                    settings, onboarded
users/{uid}/businesses/{bid}/ingredients/{id}
users/{uid}/businesses/{bid}/recipes/{id}
users/{uid}/businesses/{bid}/combos/{id}

A person can have several businesses (for example "Personal" and "Business A"). Each one keeps its own settings, business costs, ingredients, recipes and combos. The first one is created automatically with the id `main`; the account doc remembers which one is open.
```

## One-time setup

1. **Firebase project** (`margo-da2d4`, on the free Spark plan; backups need Blaze):
   - Create Firestore in **Native mode, location `asia-southeast1`**.
   - Authentication: enable **Google**, **Apple** and **Anonymous** (for trying Margo without an account).
   - Add an **iOS app** (bundle ID `com.valziyan.margo`) and an **Android app** (package `com.valziyan.margo`,
     plus the SHA-1 of your debug key and of the EAS signing key). Download `GoogleService-Info.plist` and
     `google-services.json` into the project root. They are git-ignored.
2. **EAS** (project `@valziyans-team/margo`): upload both Firebase files as *file* environment variables
   `GOOGLE_SERVICE_INFO_PLIST` and `GOOGLE_SERVICES_JSON`. The Google web client ID is already in `eas.json`.
3. **Apple**: turn on *Sign in with Apple* for the app ID.
4. **GitHub** (for rule deploys from `main`): add secrets `FIREBASE_PROJECT_ID` and `FIREBASE_SERVICE_ACCOUNT`
   (JSON key with *Firebase Rules Admin* and *Cloud Datastore Index Admin*), then set the repository variable
   `FIREBASE_DEPLOY_ENABLED=true`.

## Develop

Needs Node 24. Firebase and the sign-in libraries are native, so use a development build, not Expo Go.

```bash
npm install
cp .env.example .env.local          # fill in the Google web client ID
npx eas-cli@latest build --profile development --platform android   # or ios, once
npm start                            # then open the dev build
```

Local emulators instead of the real project: `npm run emulators` and set `EXPO_PUBLIC_USE_EMULATOR=1`.

## Checks

```bash
npm run lint
npm run typecheck
npm test              # costing math, then every screen in memory (see "Tests" in AGENTS.md)
npm run test:rules    # Firestore rules on the emulator (needs Java 21)
```

CI runs all four on every pull request. `Deploy Firebase` deploys rules and indexes from `main` after the rules
tests pass.
