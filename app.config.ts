import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Adds the Firebase config files on top of app.json. They are not committed:
 * locally they sit in the project root, and EAS builds get them from file environment variables
 * GOOGLE_SERVICES_JSON and GOOGLE_SERVICE_INFO_PLIST.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: { ...config.ios, googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST ?? './GoogleService-Info.plist' },
  android: { ...config.android, googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json' },
});
