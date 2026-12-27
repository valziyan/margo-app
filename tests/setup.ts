jest.mock('@react-native-firebase/app', () => ({}));
jest.mock('@react-native-firebase/firestore', () => require('./fake-firestore').firestoreModule);
jest.mock('@react-native-firebase/auth', () => require('./fake-auth').authModule);
jest.mock('@react-native-google-signin/google-signin', () => require('./fake-auth').googleModule);
jest.mock('@react-native-firebase/crashlytics', () => ({ getCrashlytics: () => ({}), recordError: jest.fn() }));
// Fonts load natively; the tests don't need them.
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));

// Whatever a test does, the real database has to accept what the app saved.
afterEach(() => {
  const { refused } = require('./fake-firestore');
  expect(refused.splice(0)).toEqual([]);
});
