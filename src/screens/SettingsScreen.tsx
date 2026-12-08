import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Modal, Pressable, View } from 'react-native';
import { Languages, Check } from 'lucide-react-native';
import { useAppLanguage } from '@/src/hooks/useAppLanguage';
import {
  Bug,
  ChevronRight,
  Captions,
  CheckCircle2,
  Download,
  Gauge,
  Info,
  Globe,
  Heart,
  MonitorPlay,
  Ratio,
  Server as ServerIcon,
  User,
  Users,
} from 'lucide-react-native';
import { Box } from '@/components/ui/box';
import { VStack } from '@/components/ui/vstack';
import { HStack } from '@/components/ui/hstack';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { Input, InputField } from '@/components/ui/input';
import { ScrollView } from '@/components/ui/scroll-view';
import { Focusable } from '@/src/components/Focusable';
import { useServers } from '@/src/hooks/useServers';
import { useSubtitleSettings } from '@/src/hooks/useSubtitleSettings';
import {
  getQualityLabel,
  useVideoQuality,
} from '@/src/hooks/useVideoQuality';
import {
  getAspectLabel,
  useVideoAspect,
} from '@/src/hooks/useVideoAspect';
import { getLanguageLabel } from '@/src/constants/languages';
import { getRegionName, useCatalogRegion } from '@/src/hooks/useCatalogRegion';
import { UpdateModal } from '@/src/components/UpdateModal';
import { updateService } from '@/src/services/UpdateService';
import { useFinishedMovies } from '@/src/hooks/useFinishedMovies';
import { usePlayerDebugSettings } from '@/src/hooks/usePlayerDebugSettings';
import { usePlaybackSettings } from '@/src/hooks/usePlaybackSettings';
import { useWatchParty } from '@/src/hooks/useWatchParty';
import { PARTY_DISPLAY_NAME_MAX } from '@/src/party/displayName';
import { formatMemoryGb } from '@/src/utils/deviceRecommendations';
import { TV_FOCUS_BORDER_CLASSNAME } from '@/src/utils/tv';
import type { RootStackParamList } from '@/src/navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const SettingsScreen = () => {
  const insets = useSafeAreaInsets();
  const { language, isRTL, setLanguage, t } = useAppLanguage();
  const navigation = useNavigation<Nav>();
  const { activeServer } = useServers();
  const { entries: finishedMovies } = useFinishedMovies();
  const { scraperDebugEnabled, setScraperDebugEnabled } =
    usePlayerDebugSettings();
  const { forwardBufferSeconds, effectiveForwardBufferSeconds, deviceTotalMemory } =
    usePlaybackSettings();
  const { settings: subtitleSettings } = useSubtitleSettings();
  const { preference: videoQuality } = useVideoQuality();
  const { aspect: videoAspect } = useVideoAspect();
  const subtitleLangLabel = getLanguageLabel(subtitleSettings.defaultLanguage);
  const videoQualityLabel = getQualityLabel(videoQuality);
  const videoAspectLabel = getAspectLabel(videoAspect);
  const { region } = useCatalogRegion();
  const regionName = getRegionName(region);
  const [updaterOpen, setUpdaterOpen] = useState(false);
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const { displayName, setDisplayName } = useWatchParty();
  const [nameDraft, setNameDraft] = useState(displayName);

  useEffect(() => {
    setNameDraft(displayName);
  }, [displayName]);

  return (
    <Box className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <Heading size="2xl" bold className="mb-6 mt-4 px-4 text-foreground">
        {t('settings')}
      </Heading>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <VStack space="sm" className="px-4">
          <MenuRow
            icon={Languages}
            label={t('appLanguage')}
            value={language === 'ar' ? t('arabic') : language === 'fr' ? t('french') : t('english')}
            onPress={() => setLanguagePickerOpen(true)}
          />
          <MenuRow
            icon={Users}
            label={t('joinParty')}
            value={t('partyHint')}
            onPress={() => navigation.navigate('JoinParty', {})}
          />
          <HStack className="items-center rounded-lg bg-card px-4 py-4">
            <Icon as={User} className="text-foreground" />
            <VStack className="ml-3 flex-1">
              <Text className="text-foreground">{t('partyName')}</Text>
              <Input className="mt-2">
                <InputField
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder={t('partyNameHint')}
                  maxLength={PARTY_DISPLAY_NAME_MAX}
                  autoCorrect={false}
                  onBlur={() => {
                    void setDisplayName(nameDraft).then(setNameDraft);
                  }}
                  onSubmitEditing={() => {
                    void setDisplayName(nameDraft).then(setNameDraft);
                  }}
                />
              </Input>
            </VStack>
          </HStack>
          <MenuRow
            icon={ServerIcon}
            label={t('playbackServer')}
            value={activeServer.name}
            onPress={() => navigation.navigate('ServerSettings')}
          />
          <MenuRow
            icon={Globe}
            label={t('catalogRegion')}
            value={regionName}
            onPress={() => navigation.navigate('RegionSettings')}
          />
          <MenuRow
            icon={MonitorPlay}
            label={t('videoQuality')}
            value={`${t('preferred')}: ${videoQualityLabel}`}
            onPress={() => navigation.navigate('VideoQualitySettings')}
          />
          <MenuRow
            icon={Ratio}
            label={t('videoAspect')}
            value={videoAspectLabel}
            onPress={() => navigation.navigate('VideoAspectSettings')}
          />
          <MenuRow
            icon={Captions}
            label={t('subtitles')}
            value={`${t('default')}: ${subtitleLangLabel}`}
            onPress={() => navigation.navigate('SubtitleSettings')}
          />
          <MenuRow
            icon={Gauge}
            label={t('buffering')}
            value={`${effectiveForwardBufferSeconds}s${forwardBufferSeconds == null ? ' · Auto' : ''} · ${formatMemoryGb(deviceTotalMemory)} RAM`}
            onPress={() => navigation.navigate('PlaybackPerformance')}
          />
          <MenuRow
            icon={CheckCircle2}
            label={t('finishedMovies')}
            value={`${finishedMovies.length} ${t('completed')}`}
            onPress={() => navigation.navigate('FinishedMovies')}
          />
          <MenuRow
            icon={Download}
            label={t('checkUpdates')}
            value={`${t('currentVersion')}: v${updateService.getCurrentVersion()}`}
            onPress={() => setUpdaterOpen(true)}
          />
          <MenuRow
            icon={Info}
            label={t('disclaimer')}
            value={t('disclaimerHint')}
            onPress={() => navigation.navigate('Disclaimer')}
          />
          <MenuRow
            icon={Heart}
            label={t('credits')}
            value={t('creditsHint')}
            onPress={() => navigation.navigate('Credits')}
          />
          <SwitchRow
            icon={Bug}
            label={t('debugPlayer')}
            hint={t('debugHint')}
            value={scraperDebugEnabled}
            onToggle={setScraperDebugEnabled}
          />
        </VStack>
      </ScrollView>

      <Modal
        visible={languagePickerOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setLanguagePickerOpen(false)}
      >
        <Pressable
          onPress={() => setLanguagePickerOpen(false)}
          style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: 'rgba(0,0,0,0.72)' }}
        >
          <Pressable
            onPress={() => undefined}
            style={{ width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 18, padding: 20, backgroundColor: '#202020', borderWidth: 1, borderColor: '#3A3A3A' }}
          >
            <View style={{ marginBottom: 16, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text size="xl" bold className="text-typography-white">{t('appLanguage')}</Text>
              <Text size="xs" className="mt-1" style={{ color: '#B8B8B8' }}>{t('languagePickerHint')}</Text>
            </View>
            {([
              { code: 'en' as const, label: t('english') },
              { code: 'ar' as const, label: t('arabic') },
              { code: 'fr' as const, label: t('french') },
            ]).map((option) => {
              const selected = language === option.code;
              return (
                <Pressable
                  key={option.code}
                  onPress={() => {
                    setLanguagePickerOpen(false);
                    void setLanguage(option.code);
                  }}
                  style={{ minHeight: 54, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 8, borderRadius: 12, borderWidth: 1, borderColor: selected ? '#E50914' : '#454545', backgroundColor: selected ? 'rgba(229,9,20,0.14)' : '#292929' }}
                >
                  <View style={{ width: 22, height: 22, borderRadius: 5, alignItems: 'center', justifyContent: 'center', marginRight: isRTL ? 0 : 12, marginLeft: isRTL ? 12 : 0, borderWidth: 1.5, borderColor: selected ? '#FF5963' : '#A7A7A7', backgroundColor: selected ? '#E50914' : 'transparent' }}>
                    {selected ? <Icon as={Check} size="xs" style={{ color: '#FFFFFF' }} /> : null}
                  </View>
                  <Text className="flex-1" style={{ color: selected ? '#FFFFFF' : '#E5E5E5', fontWeight: selected ? '700' : '500' }}>{option.label}</Text>
                  {selected ? <Text size="xs" style={{ color: '#FF6972' }}>{t('selected')}</Text> : null}
                </Pressable>
              );
            })}
            <Pressable onPress={() => setLanguagePickerOpen(false)} style={{ alignSelf: isRTL ? 'flex-start' : 'flex-end', paddingHorizontal: 12, paddingVertical: 10, marginTop: 2 }}>
              <Text style={{ color: '#F0F0F0', fontWeight: '600' }}>{t('cancel')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <UpdateModal
        visible={updaterOpen}
        onClose={() => setUpdaterOpen(false)}
      />
    </Box>
  );
};

const MenuRow = ({
  icon,
  label,
  value,
  onPress,
}: {
  icon: typeof ServerIcon;
  label: string;
  value?: string;
  onPress: () => void;
}) => {
  const { isRTL } = useAppLanguage();
  return (
  <Focusable
    onPress={onPress}
    className="rounded-lg"
    focusedClassName={TV_FOCUS_BORDER_CLASSNAME}
  >
    <HStack className="items-center rounded-lg bg-card px-4 py-4" style={{ flexDirection: isRTL ? "row-reverse" : "row" }}>
      <Icon as={icon} className="text-foreground" />
      <VStack style={{ flex: 1, marginLeft: isRTL ? 0 : 12, marginRight: isRTL ? 12 : 0 }}>
        <Text className="text-foreground">{label}</Text>
        {value ? (
          <Text size="xs" className="text-muted-foreground">
            {value}
          </Text>
        ) : null}
      </VStack>
      <Icon as={ChevronRight} className="text-muted-foreground" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
    </HStack>
  </Focusable>
  );
};

const SwitchRow = ({
  icon,
  label,
  hint,
  value,
  onToggle,
}: {
  icon: typeof ServerIcon;
  label: string;
  hint?: string;
  value: boolean;
  onToggle: (next: boolean) => void;
}) => {
  const { isRTL } = useAppLanguage();
  return (
  <Focusable
    onPress={() => onToggle(!value)}
    className="rounded-lg"
    focusedClassName={TV_FOCUS_BORDER_CLASSNAME}
  >
    <HStack className="items-center rounded-lg bg-card px-4 py-4" style={{ flexDirection: isRTL ? "row-reverse" : "row" }}>
      <Icon as={icon} className="text-foreground" />
      <VStack style={{ flex: 1, marginLeft: isRTL ? 0 : 12, marginRight: isRTL ? 12 : 0 }}>
        <Text className="text-foreground">{label}</Text>
        {hint ? (
          <Text size="xs" className="text-muted-foreground">
            {hint}
          </Text>
        ) : null}
      </VStack>
      <Box
        className={`h-7 w-12 justify-center rounded-full p-0.5 ${
          value ? 'bg-primary' : 'bg-background'
        }`}
      >
        <Box
          className={`h-6 w-6 rounded-full bg-foreground ${
            value ? 'ml-5' : 'ml-0'
          }`}
        />
      </Box>
    </HStack>
  </Focusable>
  );
};
