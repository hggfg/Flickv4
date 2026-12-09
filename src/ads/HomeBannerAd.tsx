import { Platform, View } from 'react-native';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import { useAdMob } from './AdMobProvider';

// Keep Google test inventory enabled until the integration is verified on a
// physical Android device and AdMob completes its app review.
const USE_TEST_ADS = true;
const BANNER_UNIT_ID = 'ca-app-pub-9842055516177175/2841847688';

export const HomeBannerAd = () => {
  const { adsReady } = useAdMob();

  if (Platform.OS !== 'android' || !adsReady) return null;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 60, marginTop: 16, marginBottom: 8 }}>
      <BannerAd
        unitId={USE_TEST_ADS ? TestIds.BANNER : BANNER_UNIT_ID}
        size={BannerAdSize.BANNER}
        onAdFailedToLoad={(error) => console.warn('[AdMob] Home banner failed to load:', error)}
      />
    </View>
  );
};
