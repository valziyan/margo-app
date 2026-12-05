import { Appearance } from 'react-native';

import type { ThemeChoice } from '@/core/types';

/** Light is the default. 'system' follows the phone's dark mode setting. */
export function applyTheme(theme: ThemeChoice = 'light') {
  Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
}
