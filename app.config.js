/** Expo config: versioning and native AdMob configuration. */
const parseVersionCode = (raw) => {
  if (raw == null || String(raw).trim() === '') return undefined;
  const n = parseInt(String(raw).trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

module.exports = ({ config }) => {
  const version = process.env.APP_VERSION?.trim() || config.version || '0.0.0';
  const versionCode =
    parseVersionCode(process.env.ANDROID_VERSION_CODE) ??
    config.android?.versionCode ??
    1;
  const androidAppId = process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID?.trim();

  if (!androidAppId) {
    throw new Error(
      'Missing EXPO_PUBLIC_ADMOB_ANDROID_APP_ID. Configure the production AdMob App ID before building Flix.',
    );
  }
  if (!/^ca-app-pub-\d+~\d+$/.test(androidAppId)) {
    throw new Error('EXPO_PUBLIC_ADMOB_ANDROID_APP_ID is not a valid AdMob App ID.');
  }

  const plugins = (config.plugins ?? []).filter(
    (plugin) =>
      (Array.isArray(plugin) ? plugin[0] : plugin) !==
      'react-native-google-mobile-ads',
  );

  return {
    ...config,
    version,
    plugins: [
      ...plugins,
      [
        'react-native-google-mobile-ads',
        {
          androidAppId,
          androidSdk: process.env.EXPO_PUBLIC_ADS_MODE === 'test' ? 'nextgen' : 'classic',
          delayAppMeasurementInit: true,
        },
      ],
    ],
    android: { ...config.android, versionCode },
  };
};
