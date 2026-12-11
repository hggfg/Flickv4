import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import mobileAds, {
  AdEventType,
  AdsConsent,
  InterstitialAd,
} from 'react-native-google-mobile-ads';
import { isTVLayout } from '@/src/utils/tv';

const TEST_ADS = process.env.EXPO_PUBLIC_ADS_MODE === 'test';
const UNIT_ID = TEST_ADS
  ? 'ca-app-pub-3940256099942544/1033173712'
  : process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_AD_UNIT_ID?.trim() ?? '';
const LAST_SHOWN_KEY = '@flix/ads/last-interstitial-shown-at';
const COOLDOWN_MS = 3 * 60 * 1000;
const LOAD_TIMEOUT_MS = 10000;
const SHOW_TIMEOUT_MS = 15000;
const CONSENT_TIMEOUT_MS = 12000;
const SDK_INIT_TIMEOUT_MS = 15000;
const CONSENT_INFO_TIMEOUT_MS = 5000;

const withTimeout = <T,>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });

let initialization: Promise<boolean> | null = null;
let sdkReady = false;
let interstitial: InterstitialAd | null = null;
let loaded = false;
let loading = false;
let showing = false;
let preparingToShow = false;
let lastShownAt = 0;
let showTimer: ReturnType<typeof setTimeout> | null = null;
let showDone: (() => void) | null = null;
const readyListeners = new Set<(ready: boolean) => void>();
const formatAdError = (error: unknown): string => {
  if (error && typeof error === 'object') {
    const value = error as { code?: unknown; message?: unknown };
    const code = value.code == null ? '' : String(value.code);
    const message = value.message == null ? '' : String(value.message);
    if (code || message) return [code, message].filter(Boolean).join(': ');
  }
  return String(error);
};

const maskUnitId = (unitId: string) => {
  if (!unitId) return 'غير متوفر';
  if (TEST_ADS) return unitId;
  return unitId.replace(/(ca-app-pub-\d+\/)\d+$/, '$1••••');
};

type AdsDiagnostics = {
  mode: string;
  consent: string;
  canRequestAds: string;
  sdk: string;
  banner: string;
  interstitial: string;
  inspector: string;
  bannerUnit: string;
  interstitialUnit: string;
  bannerError: string;
  interstitialError: string;
};
let diagnostics: AdsDiagnostics = {
  mode: TEST_ADS ? 'TEST' : 'PRODUCTION',
  consent: 'لم يبدأ فحص الموافقة',
  canRequestAds: 'غير معروف',
  sdk: 'لم يبدأ',
  banner: 'لم يبدأ',
  interstitial: 'لم يبدأ',
  inspector: 'غير مفتوح',
  bannerUnit: maskUnitId(
    TEST_ADS ? 'ca-app-pub-3940256099942544/9214589741' : process.env.EXPO_PUBLIC_ADMOB_BANNER_AD_UNIT_ID?.trim() ?? '',
  ),
  interstitialUnit: maskUnitId(UNIT_ID),
  bannerError: 'لا يوجد',
  interstitialError: 'لا يوجد',
};
const diagnosticsListeners = new Set<(value: AdsDiagnostics) => void>();
const updateDiagnostics = (patch: Partial<AdsDiagnostics>) => {
  diagnostics = { ...diagnostics, ...patch };
  diagnosticsListeners.forEach((listener) => listener({ ...diagnostics }));
};
export const getAdsDiagnostics = () => ({ ...diagnostics });
export const reportBannerAdStatus = (status: string, error?: unknown) => {
  updateDiagnostics({
    banner: status,
    ...(error !== undefined ? { bannerError: String(error) } : {}),
  });
};

export const subscribeAdsDiagnostics = (listener: (value: AdsDiagnostics) => void) => {
  diagnosticsListeners.add(listener);
  listener({ ...diagnostics });
  return () => diagnosticsListeners.delete(listener);
};

const notifyReady = (ready: boolean) => {
  sdkReady = ready;
  readyListeners.forEach((listener) => listener(ready));
};

export const openAdsInspector = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    updateDiagnostics({ inspector: 'فاحص الإعلانات متاح هنا على Android فقط' });
    return;
  }
  if (!sdkReady) {
    updateDiagnostics({ inspector: 'لم يجهز Google Mobile Ads SDK بعد' });
    return;
  }
  try {
    updateDiagnostics({ inspector: 'جارٍ فتح فاحص الإعلانات' });
    await mobileAds().openAdInspector();
    updateDiagnostics({ inspector: 'أُغلق فاحص الإعلانات' });
  } catch (error) {
    console.warn('[Flix Ads] Ad Inspector failed:', error);
    updateDiagnostics({ inspector: 'تعذر فتح الفاحص: ' + String(error) });
  }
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
  console.info('[Flix Ads] Requesting interstitial load');
  updateDiagnostics({ interstitial: 'جارٍ طلب إعلان بيني', interstitialError: 'لا يوجد' });
  try {
    interstitial.load();
  } catch (error) {
    loading = false;
    console.warn('[Flix Ads] Interstitial load threw:', error);
    updateDiagnostics({ interstitial: 'تعذر بدء طلب الإعلان البيني', interstitialError: String(error) });
  }
};

const createInterstitial = () => {
  if (interstitial || !UNIT_ID) return;
  interstitial = InterstitialAd.createForAdRequest(UNIT_ID);
  interstitial.addAdEventListener(AdEventType.LOADED, () => {
    console.info('[Flix Ads] Interstitial loaded');
    updateDiagnostics({ interstitial: 'تم تحميل الإعلان البيني', interstitialError: 'لا يوجد' });
    loaded = true;
    loading = false;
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
  interstitial.addAdEventListener(AdEventType.ERROR, (error) => {
    console.warn('[Flix Ads] Interstitial failed:', error);
    updateDiagnostics({ interstitial: 'فشل تحميل الإعلان البيني', interstitialError: formatAdError(error) });
    loaded = false;
    loading = false;
    completeShow();
  });
  loadNextInterstitial();
};

export const initializeAds = (): Promise<boolean> => {
  if (Platform.OS !== 'android' || isTVLayout) {
    updateDiagnostics({ sdk: Platform.OS !== 'android' ? 'غير مدعوم على هذه المنصة' : 'غير مفعّل على التلفاز' });
    console.info('[Flix Ads] Initialization skipped:', {
      platform: Platform.OS,
      isTVLayout,
      adsMode: TEST_ADS ? 'test' : 'production',
    });
    notifyReady(false);
    return Promise.resolve(false);
  }
  if (initialization) return initialization;

  initialization = (async () => {
    try {
      // UMP refreshes consent status on each launch. Never block app startup
      // on the consent UI or network; unavailable consent means no ad request.
      try {
        await withTimeout(AdsConsent.gatherConsent(), CONSENT_TIMEOUT_MS, 'UMP consent gathering');
      } catch (error) {
        console.warn('[Flix Ads] UMP gatherConsent failed:', error);
        updateDiagnostics({ consent: 'تعذر إكمال فحص الموافقة', interstitialError: String(error) });
        // Continue to inspect the persisted consent state below.
      }
      const consent = await withTimeout(AdsConsent.getConsentInfo(), CONSENT_INFO_TIMEOUT_MS, 'UMP consent info');
      updateDiagnostics({ consent: String(consent.status), canRequestAds: consent.canRequestAds ? 'نعم' : 'لا' });
      console.info('[Flix Ads] Consent/request configuration:', {
        adsMode: TEST_ADS ? 'test' : 'production',
        bannerUnitId: diagnostics.bannerUnit,
        interstitialUnitId: diagnostics.interstitialUnit,
      });
      console.info('[Flix Ads] UMP consent state:', {
        canRequestAds: consent.canRequestAds,
        status: consent.status,
        isConsentFormAvailable: consent.isConsentFormAvailable,
      });
      if (!consent.canRequestAds) {
        updateDiagnostics({ sdk: 'متوقف: الموافقة لا تسمح بطلب الإعلانات' });
        console.warn('[Flix Ads] Ads blocked by UMP: canRequestAds=false; no ad requests will be made');
        notifyReady(false);
        return false;
      }
      await withTimeout(mobileAds().initialize(), SDK_INIT_TIMEOUT_MS, 'Google Mobile Ads SDK initialization');
      console.info('[Flix Ads] Google Mobile Ads SDK initialized');
      updateDiagnostics({ sdk: 'جاهز' });
      notifyReady(true);
      if (UNIT_ID) {
        createInterstitial();
      } else {
        updateDiagnostics({ interstitial: 'معرّف الإعلان البيني غير موجود؛ البانر مستقل ويمكنه العمل' });
        console.warn('[Flix Ads] Interstitial disabled: missing interstitial unit ID; banner initialization remains available');
      }
      return true;
    } catch (error) {
      console.warn('[Flix Ads] Initialization failed:', error);
      updateDiagnostics({ sdk: 'فشل التهيئة', interstitialError: String(error) });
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
    const startedAt = Date.now();
    const poll = setInterval(() => {
      if (loaded) {
        clearInterval(poll);
        resolve(true);
      } else if (Date.now() - startedAt >= LOAD_TIMEOUT_MS) {
        clearInterval(poll);
        loading = false;
        console.warn('[Flix Ads] Interstitial load timed out after', LOAD_TIMEOUT_MS, 'ms');
        updateDiagnostics({ interstitial: 'انتهت مهلة تحميل الإعلان البيني', interstitialError: 'انتهت المهلة دون استلام إعلان' });
        resolve(false);
      }
    }, 100);
    loadNextInterstitial();
  });

export const showInterstitialBeforePlayback = async (): Promise<void> => {
  if (
    !sdkReady ||
    !interstitial ||
    showing ||
    preparingToShow ||
    isTVLayout ||
    AppState.currentState !== 'active'
  ) return;

  preparingToShow = true;
  try {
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
        void interstitial?.show().catch((error) => {
          console.warn('[Flix Ads] Interstitial show failed:', error);
          loaded = false;
          completeShow();
        });
      } catch (error) {
        console.warn('[Flix Ads] Interstitial show threw:', error);
        loaded = false;
        completeShow();
      }
    });
  } catch (error) {
    console.warn('[Flix Ads] Unexpected interstitial flow error:', error);
    // Ads are strictly optional: never block playback because of an ad error.
  } finally {
    preparingToShow = false;
  }
};
