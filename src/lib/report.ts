import { getCrashlytics, recordError } from '@react-native-firebase/crashlytics';

// Starts Crashlytics, which also catches crashes and unhandled errors by itself.
// It only sends reports from release builds; debug builds stay quiet by default.
const crashlytics = getCrashlytics();

/** Logs a problem we handled, so it shows up in Firebase > Crashlytics. Never put recipe or business names in `what`. */
export function reportError(what: string, e: unknown) {
  console.warn(`[margo] ${what}`, e);
  recordError(crashlytics, e instanceof Error ? e : new Error(String(e)), what);
}
