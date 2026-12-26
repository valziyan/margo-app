import type { ConfigContext, ExpoConfig } from 'expo/config';

type Plugins = NonNullable<ExpoConfig['plugins']>;

/** The Firebase emulators speak plain http, which Android blocks in release builds. Test builds allow it. */
const allowHttp = (plugins: Plugins): Plugins =>
  plugins.map((p) => {
    if (!Array.isArray(p) || p[0] !== 'expo-build-properties') return p;
    return [p[0], { ...p[1], android: { ...p[1].android, usesCleartextTraffic: true } }];
  });

/**
 * Adds the Firebase config files on top of app.json. They are not committed:
 * locally they sit in the project root, and EAS builds get them from file environment variables
 * GOOGLE_SERVICES_JSON and GOOGLE_SERVICE_INFO_PLIST.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  plugins: process.env.EXPO_PUBLIC_USE_EMULATOR === '1' ? allowHttp(config.plugins ?? []) : config.plugins,
  ios: { ...config.ios, googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist' },
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json' },
});
