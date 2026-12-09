import { useEffect, useRef, useState } from 'react';
import { useAdMob } from '@/src/ads/AdMobProvider';
import { interstitialAd, AdEventType } from '@/src/ads/InterstitialAdController';
import {
  NavigationContainer,
  DarkTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SplashScreen } from '@/src/screens/SplashScreen';
import { DetailScreen } from '@/src/screens/DetailScreen';
import { PlayerScreen } from '@/src/screens/PlayerScreen';
import { LivePlayerScreen } from '@/src/screens/LivePlayerScreen';
import { ViewMoreScreen } from '@/src/screens/ViewMoreScreen';
import { SubtitleSettingsScreen } from '@/src/screens/SubtitleSettingsScreen';
import { ServerSettingsScreen } from '@/src/screens/ServerSettingsScreen';
import { VideoQualitySettingsScreen } from '@/src/screens/VideoQualitySettingsScreen';
import { VideoAspectSettingsScreen } from '@/src/screens/VideoAspectSettingsScreen';
import { RegionSettingsScreen } from '@/src/screens/RegionSettingsScreen';
import { PlaybackPerformanceScreen } from '@/src/screens/PlaybackPerformanceScreen';
import { DisclaimerScreen } from '@/src/screens/DisclaimerScreen';
import { CreditsScreen } from '@/src/screens/CreditsScreen';
import { FinishedMoviesScreen } from '@/src/screens/FinishedMoviesScreen';
import { TabNavigator } from './TabNavigator';
import { TVNavigator } from './TVNavigator';
import { JoinPartyScreen } from '@/src/screens/JoinPartyScreen';
import { PartyLinkHandler } from '@/src/components/party/PartyLinkHandler';
import { PartySessionBar } from '@/src/components/party/PartySessionBar';
import { isTVLayout } from '@/src/utils/tv';
import { isTablet } from '@/src/utils/responsive';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Phones are locked to portrait everywhere; only the Player screen may rotate
// to landscape. Tablets, TVs, and Mac Catalyst windows are free to rotate
// (`default`) since they can be resized/oriented arbitrarily.
const flexibleDevice = isTVLayout || isTablet();
const appOrientation = flexibleDevice ? 'default' : 'portrait';
// The player is always landscape, on every form factor.
const playerOrientation = 'landscape';

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#000000',
    card: '#000000',
    primary: '#E50914',
    text: '#FFFFFF',
    border: '#1f1f1f',
  },
};

export const AppNavigator = () => {
  const [routeName, setRouteName] = useState<string | undefined>();
  const { adsReady } = useAdMob();
  const interstitialLoaded = useRef(false);
  const eligibleTransitions = useRef(0);
  const lastInterstitialAt = useRef(0);
  const previousRoute = useRef<string | undefined>();

  useEffect(() => {
    if (!adsReady) return;
    const unsubscribeLoaded = interstitialAd.addAdEventListener(AdEventType.LOADED, () => {
      interstitialLoaded.current = true;
    });
    const unsubscribeClosed = interstitialAd.addAdEventListener(AdEventType.CLOSED, () => {
      interstitialLoaded.current = false;
      interstitialAd.load();
    });
    const unsubscribeFailed = interstitialAd.addAdEventListener(AdEventType.ERROR, () => {
      interstitialLoaded.current = false;
    });
    interstitialAd.load();
    return () => {
      unsubscribeLoaded();
      unsubscribeClosed();
      unsubscribeFailed();
    };
  }, [adsReady]);
  const syncRoute = () => {
    if (!navigationRef.isReady()) return;
    const nextRoute = navigationRef.getCurrentRoute()?.name;
    setRouteName(nextRoute);
    const previous = previousRoute.current;
    previousRoute.current = nextRoute;
    if (!adsReady || !previous || !nextRoute) return;
    const excluded = new Set(['Splash', 'Player', 'LivePlayer']);
    if (excluded.has(previous) || excluded.has(nextRoute)) return;
    eligibleTransitions.current += 1;
    const now = Date.now();
    if (eligibleTransitions.current >= 5 &&
        now - lastInterstitialAt.current >= 5 * 60 * 1000 &&
        interstitialLoaded.current) {
      eligibleTransitions.current = 0;
      lastInterstitialAt.current = now;
      interstitialLoaded.current = false;
      void interstitialAd.show().catch((error) => {
        console.warn('[AdMob] Interstitial could not be shown:', error);
        interstitialAd.load();
      });
    }
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      onReady={syncRoute}
      onStateChange={syncRoute}
    >
      <PartyLinkHandler />
      <PartySessionBar routeName={routeName} />
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          orientation: appOrientation,
        }}
      >
        <Stack.Screen
          name="Splash"
          component={SplashScreen}
          options={{ animation: 'fade' }}
        />
        <Stack.Screen
          name="Main"
          component={isTVLayout ? TVNavigator : TabNavigator}
        />
        <Stack.Screen
          name="Detail"
          component={DetailScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="ViewMore" component={ViewMoreScreen} />
        <Stack.Screen
          name="SubtitleSettings"
          component={SubtitleSettingsScreen}
        />
        <Stack.Screen name="ServerSettings" component={ServerSettingsScreen} />
        <Stack.Screen
          name="VideoQualitySettings"
          component={VideoQualitySettingsScreen}
        />
        <Stack.Screen
          name="VideoAspectSettings"
          component={VideoAspectSettingsScreen}
        />
        <Stack.Screen name="RegionSettings" component={RegionSettingsScreen} />
        <Stack.Screen
          name="PlaybackPerformance"
          component={PlaybackPerformanceScreen}
        />
        <Stack.Screen name="Disclaimer" component={DisclaimerScreen} />
        <Stack.Screen name="Credits" component={CreditsScreen} />
        <Stack.Screen name="FinishedMovies" component={FinishedMoviesScreen} />
        <Stack.Screen name="JoinParty" component={JoinPartyScreen} />
        <Stack.Screen
          name="Player"
          component={PlayerScreen}
          options={{ animation: 'fade', orientation: playerOrientation }}
        />
        <Stack.Screen
          name="LivePlayer"
          component={LivePlayerScreen}
          options={{ animation: 'fade', orientation: playerOrientation }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};
