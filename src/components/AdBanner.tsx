import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BannerAd as GoogleBannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { getAdsDiagnostics, getAdsReady, openAdsInspector, reportBannerAdStatus, subscribeAdsReady, subscribeAdsDiagnostics } from '@/src/services/ads';
import { isTVLayout } from '@/src/utils/tv';

const TEST_ADS = process.env.EXPO_PUBLIC_ADS_MODE === 'test';
const UNIT_ID = TEST_ADS
  ? 'ca-app-pub-3940256099942544/9214589741'
  : process.env.EXPO_PUBLIC_ADMOB_BANNER_AD_UNIT_ID?.trim() ?? '';

export const AdBanner = () => {
  const [ready, setReady] = useState(getAdsReady());
  const [diagnostics, setDiagnostics] = useState(getAdsDiagnostics());
  useEffect(() => {
    const unsubscribe = subscribeAdsReady((nextReady) => {
      console.info('[Flix Ads] Banner readiness changed:', nextReady);
      setReady(nextReady);
    });
    return unsubscribe;
  }, []);

  useEffect(() => subscribeAdsDiagnostics(setDiagnostics), []);

  useEffect(() => {
    if (!ready) {
      reportBannerAdStatus('بانتظار جاهزية خدمة Google');
      console.info('[Flix Ads] Banner not rendered: SDK is not ready');
    } else if (!UNIT_ID) {
      reportBannerAdStatus('لم يبدأ الطلب: معرّف الشريط غير موجود');
      console.warn('[Flix Ads] Banner not rendered: missing ad unit ID');
    } else if (Platform.OS !== 'android') {
      reportBannerAdStatus('غير مدعوم على هذه المنصة');
      console.info('[Flix Ads] Banner not rendered: non-Android platform');
    } else if (isTVLayout) {
      reportBannerAdStatus('غير مفعّل على التلفاز');
      console.info('[Flix Ads] Banner not rendered: TV layout');
    } else {
      reportBannerAdStatus('جارٍ طلب الإعلان الشريطي');
      console.info('[Flix Ads] Requesting banner ad');
    }
  }, [ready]);

  if (Platform.OS !== 'android' || isTVLayout) return null;
  const showBanner = ready && Boolean(UNIT_ID);

  return (
    <View pointerEvents="box-none" style={styles.container}>
      {showBanner ? (
        <GoogleBannerAd
          unitId={UNIT_ID}
          size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
          onAdLoaded={() => {
            console.info('[Flix Ads] Banner loaded');
            reportBannerAdStatus('تم تحميل الإعلان الشريطي');
          }}
          onAdFailedToLoad={(error) => {
            console.warn('[Flix Ads] Banner failed:', { code: error.code, message: error.message, error });
            reportBannerAdStatus('فشل تحميل الإعلان الشريطي', error);
          }}
        />
      ) : null}
      {TEST_ADS ? (
        <View style={styles.diagnostics}>
          <Text style={styles.heading}>تشخيص الإعلانات - {diagnostics.mode}</Text>
          <Text style={styles.line}>الموافقة: {diagnostics.consent}</Text>
          <Text style={styles.line}>السماح بطلب الإعلانات: {diagnostics.canRequestAds}</Text>
          <Text style={styles.line}>خدمة Google: {diagnostics.sdk}</Text>
          <Text style={[styles.line, styles.ltr]}>معرّف الشريط: {diagnostics.bannerUnit}</Text>
          <Text style={styles.line}>حالة الشريط: {diagnostics.banner}</Text>
          <Text style={styles.error}>خطأ الشريط: {diagnostics.bannerError}</Text>
          <Text style={[styles.line, styles.ltr]}>معرّف الإعلان البيني: {diagnostics.interstitialUnit}</Text>
          <Text style={styles.line}>حالة الإعلان البيني: {diagnostics.interstitial}</Text>
          <Text style={styles.error}>خطأ الإعلان البيني: {diagnostics.interstitialError}</Text>
          <Text style={styles.line}>حالة فاحص الإعلانات: {diagnostics.inspector}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={!ready}
            onPress={() => { void openAdsInspector(); }}
            style={({ pressed }) => [styles.inspectorButton, (!ready || pressed) ? styles.inspectorButtonMuted : null]}
          >
            <Text style={styles.inspectorButtonText}>فتح فاحص الإعلانات (Ad Inspector)</Text>
          </Pressable>
          {!ready ? <Text style={styles.line}>سيُتاح الفاحص بعد جاهزية خدمة Google.</Text> : null}
          {!showBanner ? <Text style={styles.line}>طلب الشريط غير مفعّل حالياً.</Text> : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  diagnostics: {
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#171717',
  },
  heading: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  line: { color: '#FFFFFF', fontSize: 11, marginTop: 2 },
  error: { color: '#FF8A80', fontSize: 10, marginTop: 3 },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  inspectorButton: { backgroundColor: '#D71920', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 9, marginTop: 8, alignSelf: 'stretch', alignItems: 'center' },
  inspectorButtonMuted: { opacity: 0.5 },
  inspectorButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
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
