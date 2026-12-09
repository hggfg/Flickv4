/**
 * Expo config — version fields come from `.env` so releases only need an
 * env bump (+ native rebuild), not edits to app.json.
 *
 * - APP_VERSION → expo.version (user-facing, e.g. "2.1.5")
 * - ANDROID_VERSION_CODE → android.versionCode (integer, must increase each APK)
 *
 * Static fields stay in app.json; this file merges overrides on top.
 */

const parseVersionCode = (raw) => {
  if (raw == null || String(raw).trim() === '') return undefined;
  const n = parseInt(String(raw).trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

/** @param {{ config: import('expo/config').ExpoConfig }} ctx */
module.exports = ({ config }) => {
  const version =
    process.env.APP_VERSION?.trim() || config.version || '0.0.0';
  const versionCode =
    parseVersionCode(process.env.ANDROID_VERSION_CODE) ??
    config.android?.versionCode ??
    1;

  const existingPlugins = config.plugins ?? [];
  const plugins = existingPlugins.filter(
    (plugin) =>
      (Array.isArray(plugin) ? plugin[0] : plugin) !==
      'react-native-google-mobile-ads',
  );

  // Google's published sample App IDs are safe build-time fallbacks. Supply
  // your own App IDs through EXPO_PUBLIC_ADMOB_* for production inventory.
  const androidAdMobAppId =
    process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID?.trim() ||
    'ca-app-pub-3940256099942544~3347511713';
  const iosAdMobAppId =
    process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID?.trim() ||
    'ca-app-pub-3940256099942544~1458002511';

  return {
    ...config,
    version,
    plugins: [
      ...plugins,
      [
        'react-native-google-mobile-ads',
        {
          androidAppId: androidAdMobAppId,
          iosAppId: iosAdMobAppId,
          delayAppMeasurementInit: true,
          userTrackingUsageDescription:
            'Flix uses this identifier to provide relevant advertising.',
        },
      ],
    ],
    android: {
      ...config.android,
      versionCode,
    },
  };
};
