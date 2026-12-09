import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  InterstitialAd,
  TestIds,
} from 'react-native-google-mobile-ads';
import { isTVLayout } from '@/src/utils/tv';

const INTERSTITIAL_COOLDOWN_MS = 3 * 60 * 1000;
const LAST_INTERSTITIAL_KEY = '@flix/ads/last-interstitial-shown-at';
const INTERSTITIAL_UNIT_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_AD_UNIT_ID?.trim() ?? '';

let initialization: Promise<boolean> | null = null;
let initialized = false;
let interstitial: InterstitialAd | null = null;
let interstitialLoaded = false;
let interstitialLoading = false;
let interstitialShowing = false;
let lastShownAt = 0;
let showResolver: (() => void) | null = null;
const loadWaiters: Array<(ready: boolean) => void> = [];
const readyListeners = new Set<(ready: boolean) => void>();

const setAdsReady = (ready: boolean) => {
  initialized = ready;
  readyListeners.forEach((listener) => listener(ready));
};

export const getAdsReady = (): boolean => initialized;

export const subscribeAdsReady = (listener: (ready: boolean) => void) => {
  readyListeners.add(listener);
  listener(initialized);
  return () => {
    readyListeners.delete(listener);
  };
};

const resolveLoadWaiters = (ready: boolean) => {
  while (loadWaiters.length) loadWaiters.shift()?.(ready);
};

const finishShowing = () => {
  interstitialShowing = false;
  const resolve = showResolver;
  showResolver = null;
  resolve?.();
};

const loadInterstitial = () => {
  if (!interstitial || interstitialLoaded || interstitialLoading) return;
  interstitialLoading = true;
  try {
    interstitial.load();
  } catch {
    interstitialLoading = false;
    interstitialLoaded = false;
    resolveLoadWaiters(false);
  }
};

const createInterstitial = () => {
  if (interstitial || !INTERSTITIAL_UNIT_ID) return;
  interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_UNIT_ID);
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    interstitialLoaded = true;
    interstitialLoading = false;
    resolveLoadWaiters(true);
  });
  interstitial.addAdEventListener(AdEventType.OPENED, () => {
    lastShownAt = Date.now();
    void AsyncStorage.setItem(LAST_INTERSTITIAL_KEY, String(lastShownAt)).catch(() => {});
  });
  interstitial.addAdEventListener(AdEventType.CLOSED, () => {
    interstitialLoaded = false;
    interstitialLoading = false;
    finishShowing();
    loadInterstitial();
  });
  interstitial.addAdEventListener(AdEventType.ERROR, () => {
    interstitialLoaded = false;
    interstitialLoading = false;
    resolveLoadWaiters(false);
    finishShowing();
    // Retry only at the next playback transition to avoid a rapid retry loop.
  });
  loadInterstitial();
};

/**
 * UMP consent is refreshed at every app launch. The Mobile Ads SDK is only
 * initialized after UMP confirms that ad requests are allowed.
 */
export const initializeAds = (): Promise<boolean> => {
  if (
    (Platform.OS !== 'android' && Platform.OS !== 'ios') ||
    isTVLayout
  ) {
    return Promise.resolve(false);
  }
  if (initialization) return initialization;

  initialization = (async () => {
    try {
      await AdsConsent.gatherConsent();
    } catch {
      // UMP can fail to refresh online; the previous session's consent may
      // still permit requests, so inspect the current cached consent state.
    }

    try {
      const consent = await AdsConsent.getConsentInfo();
      if (!consent.canRequestAds) return false;
      await mobileAds().initialize();
      setAdsReady(true);
      createInterstitial();
      return true;
    } catch {
      setAdsReady(false);
      return false;
    }
  })().then((ready) => {
    if (!ready) initialization = null;
    return ready;
  });

  return initialization;
};

const waitForInterstitial = (): Promise<boolean> => {
  if (interstitialLoaded) return Promise.resolve(true);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      const index = loadWaiters.indexOf(finish);
      if (index >= 0) loadWaiters.splice(index, 1);
      resolve(ready);
    };
    const timeout = setTimeout(() => finish(false), 1800);
    loadWaiters.push(finish);
    loadInterstitial();
  });
};

/**
 * Show an interstitial only at a playback transition, never from a player
 * screen. A persisted timestamp enforces a three-minute cap across launches.
 * Playback proceeds immediately when consent, inventory, or presentation
 * is unavailable.
 */
export const showInterstitialBeforePlayback = async (): Promise<void> => {
  if (isTVLayout || !initialized || interstitialShowing || !interstitial) return;

  try {
    const stored = Number(await AsyncStorage.getItem(LAST_INTERSTITIAL_KEY));
    const previousShownAt = Math.max(lastShownAt, Number.isFinite(stored) ? stored : 0);
    if (previousShownAt > 0 && Date.now() - previousShownAt < INTERSTITIAL_COOLDOWN_MS) {
      return;
    }
  } catch {
    // Continue with the in-memory cap if local storage is unavailable.
    if (lastShownAt > 0 && Date.now() - lastShownAt < INTERSTITIAL_COOLDOWN_MS) {
      return;
    }
  }

  const ready = await waitForInterstitial();
  if (!ready || !interstitialLoaded || interstitialShowing || !interstitial) return;

  interstitialShowing = true;
  await new Promise<void>((resolve) => {
    showResolver = resolve;
    try {
      void interstitial?.show().catch(() => {
        interstitialLoaded = false;
        finishShowing();
        loadInterstitial();
      });
    } catch {
      interstitialLoaded = false;
      finishShowing();
      loadInterstitial();
    }
  });
};
