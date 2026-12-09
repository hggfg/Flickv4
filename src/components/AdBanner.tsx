import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  BannerAd as GoogleBannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';
import { getAdsReady, subscribeAdsReady } from '@/src/services/ads';
import { isTVLayout } from '@/src/utils/tv';

const BANNER_UNIT_ID = __DEV__
  ? TestIds.ADAPTIVE_BANNER
  : process.env.EXPO_PUBLIC_ADMOB_BANNER_AD_UNIT_ID?.trim() ?? '';

export const AdBanner = () => {
  const [adsReady, setAdsReady] = useState(getAdsReady());

  useEffect(() => subscribeAdsReady(setAdsReady), []);

  if (
    !adsReady ||
    isTVLayout ||
    (Platform.OS !== 'android' && Platform.OS !== 'ios') ||
    !BANNER_UNIT_ID
  ) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      <GoogleBannerAd
        unitId={BANNER_UNIT_ID}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => {
          // A missing fill should not affect navigation or playback.
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
    alignItems: 'center',
    backgroundColor: '#000000',
  },
});
