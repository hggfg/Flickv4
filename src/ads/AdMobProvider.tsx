import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import mobileAds, { AdsConsent } from 'react-native-google-mobile-ads';

interface AdMobContextValue {
  adsReady: boolean;
}

const AdMobContext = createContext<AdMobContextValue>({ adsReady: false });

export const useAdMob = () => useContext(AdMobContext);

export const AdMobProvider = ({ children }: { children: ReactNode }) => {
  const [adsReady, setAdsReady] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    let active = true;
    const initializeAds = async () => {
      try {
        // UMP obtains and remembers consent where it is legally required.
        // Do not initialize the Mobile Ads SDK unless ad requests are allowed.
        const consent = await AdsConsent.gatherConsent();
        if (!active || !consent.canRequestAds) return;

        await mobileAds().initialize();
        if (active) setAdsReady(true);
      } catch (error) {
        // Advertising failures must never prevent Flix from opening.
        console.warn('[AdMob] Initialization unavailable:', error);
      }
    };

    void initializeAds();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({ adsReady }), [adsReady]);
  return <AdMobContext.Provider value={value}>{children}</AdMobContext.Provider>;
};
