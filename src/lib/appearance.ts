import { Appearance } from 'react-native';

import type { Settings } from '@/core/types';

/** Light is the default. 'system' follows the phone's dark mode setting. */
export function applyTheme(theme: Settings['theme'] = 'light') {
  Appearance.setColorScheme(theme === 'system' ? 'unspecified' : theme);
}
