import { AdEventType, InterstitialAd, TestIds } from 'react-native-google-mobile-ads';

const USE_TEST_ADS = true;
const INTERSTITIAL_UNIT_ID = 'ca-app-pub-9842055516177175/7714900418';

export const interstitialAd = InterstitialAd.createForAdRequest(
  USE_TEST_ADS ? TestIds.INTERSTITIAL : INTERSTITIAL_UNIT_ID,
);

export { AdEventType };
