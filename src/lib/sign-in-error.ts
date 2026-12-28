import { Alert } from 'react-native';

import { reportError } from '@/lib/report';

const MESSAGES: Record<string, string> = {
  'auth/network-request-failed': 'Check your internet connection and try again.',
  'auth/operation-not-allowed': 'This way of starting isn’t available right now. Please choose another one.',
  'auth/admin-restricted-operation': 'This way of starting isn’t available right now. Please choose another one.',
};

/** Reports a failed sign-in and tells the person what they can do. */
export function showSignInError(e: unknown) {
  reportError('sign in failed', e);
  const code = (e as { code?: string } | null)?.code ?? '';
  Alert.alert("Couldn't sign in", MESSAGES[code] ?? (e instanceof Error ? e.message : 'Please try again.'));
}
