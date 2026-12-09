import { Platform } from 'react-native';
import mobileAds, {
  AdEventType,
  InterstitialAd,
  TestIds,
} from 'react-native-google-mobile-ads';

const PLAYBACK_INTERSTITIAL_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : 'ca-app-pub-9842055516177175/7714900418';

let interstitial: InterstitialAd | null = null;
let initialization: Promise<void> | null = null;
let loaded = false;
let loading = false;
let showResolver: (() => void) | null = null;
const loadWaiters: Array<(ready: boolean) => void> = [];

const resolveLoadWaiters = (ready: boolean) => {
  while (loadWaiters.length) loadWaiters.shift()?.(ready);
};

export const initializePlaybackAds = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  if (initialization) return initialization;

  initialization = (async () => {
    try {
      await mobileAds().initialize();
      interstitial = InterstitialAd.createForAdRequest(
        PLAYBACK_INTERSTITIAL_ID,
        { requestNonPersonalizedAdsOnly: true },
      );
      interstitial.addAdEventListener(AdEventType.LOADED, () => {
        loaded = true;
        loading = false;
        resolveLoadWaiters(true);
      });
      interstitial.addAdEventListener(AdEventType.CLOSED, () => {
        loaded = false;
        showResolver?.();
        showResolver = null;
        loadNextAd();
      });
      interstitial.addAdEventListener(AdEventType.ERROR, () => {
        loaded = false;
        loading = false;
        showResolver?.();
        showResolver = null;
        resolveLoadWaiters(false);
      });
      loadNextAd();
    } catch {
      initialization = null;
    }
  })();

  return initialization;
};

const loadNextAd = () => {
  if (!interstitial || loaded || loading) return;
  loading = true;
  try {
    interstitial.load();
  } catch {
    loading = false;
    resolveLoadWaiters(false);
  }
};

export const showPlaybackInterstitial = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;

  await initializePlaybackAds();
  if (!interstitial) return;

  if (!loaded) {
    const ready = await Promise.race([
      new Promise<boolean>((resolve) => loadWaiters.push(resolve)),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 2500)),
    ]);
    if (!ready || !loaded) return;
  }

  await new Promise<void>((resolve) => {
    showResolver = resolve;
    try {
      void interstitial?.show();
    } catch {
      showResolver = null;
      resolve();
      loaded = false;
      loadNextAd();
    }
  });
};
