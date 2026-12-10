import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  InterstitialAd,
} from 'react-native-google-mobile-ads';
import { isTVLayout } from '@/src/utils/tv';

const UNIT_ID = process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_AD_UNIT_ID?.trim() ?? '';
const LAST_SHOWN_KEY = '@flix/ads/last-interstitial-shown-at';
const COOLDOWN_MS = 3 * 60 * 1000;
const LOAD_TIMEOUT_MS = 2500;
const SHOW_TIMEOUT_MS = 15000;

let initialization: Promise<boolean> | null = null;
let sdkReady = false;
let interstitial: InterstitialAd | null = null;
let loaded = false;
let loading = false;
let showing = false;
let lastShownAt = 0;
let loadTimer: ReturnType<typeof setTimeout> | null = null;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let showDone: (() => void) | null = null;
const readyListeners = new Set<(ready: boolean) => void>();

const notifyReady = (ready: boolean) => {
  sdkReady = ready;
  readyListeners.forEach((listener) => listener(ready));
};

export const getAdsReady = () => sdkReady;

export const subscribeAdsReady = (listener: (ready: boolean) => void) => {
  readyListeners.add(listener);
  listener(sdkReady);
  return () => readyListeners.delete(listener);
};

const completeShow = () => {
  if (showTimer) clearTimeout(showTimer);
  showTimer = null;
  showing = false;
  const done = showDone;
  showDone = null;
  done?.();
};

const loadNextInterstitial = () => {
  if (!interstitial || loading || loaded || !sdkReady || !UNIT_ID) return;
  loading = true;
  try {
    interstitial.load();
  } catch {
    loading = false;
  }
};

const createInterstitial = () => {
  if (interstitial || !UNIT_ID) return;
  interstitial = InterstitialAd.createForAdRequest(UNIT_ID);
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    loaded = true;
    loading = false;
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = null;
  });
  interstitial.addAdEventListener(AdEventType.OPENED, () => {
    lastShownAt = Date.now();
    void AsyncStorage.setItem(LAST_SHOWN_KEY, String(lastShownAt)).catch(() => {});
  });
  interstitial.addAdEventListener(AdEventType.CLOSED, () => {
    loaded = false;
    loading = false;
    completeShow();
    loadNextInterstitial();
  });
  interstitial.addAdEventListener(AdEventType.ERROR, () => {
    loaded = false;
    loading = false;
    completeShow();
  });
  loadNextInterstitial();
};

export const initializeAds = (): Promise<boolean> => {
  if (Platform.OS !== 'android' || isTVLayout || !UNIT_ID) {
    return Promise.resolve(false);
  }
  if (initialization) return initialization;

  initialization = (async () => {
    try {
      // UMP refreshes consent status on each launch. Never block app startup
      // on the consent UI or network; unavailable consent means no ad request.
      try {
        await AdsConsent.gatherConsent();
      } catch {
        // Continue to inspect the persisted consent state below.
      }
      const consent = await AdsConsent.getConsentInfo();
      if (!consent.canRequestAds) return false;
      await mobileAds().initialize();
      notifyReady(true);
      createInterstitial();
      return true;
    } catch {
      notifyReady(false);
      return false;
    }
  })().then((ready) => {
    if (!ready) initialization = null; // allow a later retry
    return ready;
  });

  return initialization;
};

const waitForLoad = () =>
  new Promise<boolean>((resolve) => {
    if (loaded) return resolve(true);
    if (!interstitial) return resolve(false);
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      loadTimer = null;
      resolve(false);
    }, LOAD_TIMEOUT_MS);
    const unsubscribeLoaded = interstitial.addAdEventListener(AdEventType.LOADED, () => {
      if (loadTimer) clearTimeout(loadTimer);
      loadTimer = null;
      unsubscribeLoaded();
      resolve(true);
    });
    const unsubscribeError = interstitial.addAdEventListener(AdEventType.ERROR, () => {
      if (loadTimer) clearTimeout(loadTimer);
      loadTimer = null;
      unsubscribeLoaded();
      unsubscribeError();
      resolve(false);
    });
    loadNextInterstitial();
  });

export const showInterstitialBeforePlayback = async (): Promise<void> => {
  if (!sdkReady || !interstitial || showing || isTVLayout) return;
  if (AppState.currentState !== 'active') return;

  try {
    const stored = Number(await AsyncStorage.getItem(LAST_SHOWN_KEY));
    const previous = Math.max(lastShownAt, Number.isFinite(stored) ? stored : 0);
    if (previous && Date.now() - previous < COOLDOWN_MS) return;
  } catch {
    if (lastShownAt && Date.now() - lastShownAt < COOLDOWN_MS) return;
  }

  if (!loaded) loadNextInterstitial();
  if (!(await waitForLoad()) || !interstitial || !loaded || showing) return;
  showing = true;
  await new Promise<void>((resolve) => {
    showDone = resolve;
    showTimer = setTimeout(completeShow, SHOW_TIMEOUT_MS);
    try {
      void interstitial?.show().catch(() => {
        loaded = false;
        completeShow();
      });
    } catch {
      loaded = false;
      completeShow();
    }
  });
};
