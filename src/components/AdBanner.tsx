import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BannerAd as GoogleBannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { getAdsReady, subscribeAdsReady } from '@/src/services/ads';
import { isTVLayout } from '@/src/utils/tv';

const TEST_ADS = process.env.EXPO_PUBLIC_ADS_MODE === 'test';
const UNIT_ID = TEST_ADS
  ? 'ca-app-pub-3940256099942544/9214589741'
  : process.env.EXPO_PUBLIC_ADMOB_BANNER_AD_UNIT_ID?.trim() ?? '';

export const AdBanner = () => {
  const [ready, setReady] = useState(getAdsReady());
  useEffect(() => {
    const unsubscribe = subscribeAdsReady((nextReady) => {
      console.info('[Flix Ads] Banner readiness changed:', nextReady);
      setReady(nextReady);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!ready) console.info('[Flix Ads] Banner not rendered: SDK is not ready');
    else if (!UNIT_ID) console.warn('[Flix Ads] Banner not rendered: missing ad unit ID');
    else if (Platform.OS !== 'android') console.info('[Flix Ads] Banner not rendered: non-Android platform');
    else if (isTVLayout) console.info('[Flix Ads] Banner not rendered: TV layout');
    else console.info('[Flix Ads] Requesting banner ad');
  }, [ready]);

  if (!ready || !UNIT_ID || Platform.OS !== 'android' || isTVLayout) return null;

  return (
    <View pointerEvents="box-none" style={styles.container}>
      <GoogleBannerAd
        unitId={UNIT_ID}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        onAdLoaded={() => console.info('[Flix Ads] Banner loaded')}
        onAdFailedToLoad={(error) => {
          console.warn('[Flix Ads] Banner failed:', error);
          // Ad errors must never affect app navigation.
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    backgroundColor: '#000000',
    left: 0,
    position: 'absolute',
    right: 0,
    bottom: 0,
    zIndex: 20,
  },
});
