import { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet } from 'react-native';
import { Check, FlaskConical, Plus, X } from 'lucide-react-native';
import { Box } from '@/components/ui/box';
import { VStack } from '@/components/ui/vstack';
import { HStack } from '@/components/ui/hstack';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { Button, ButtonText, ButtonIcon } from '@/components/ui/button';
import { Input, InputField } from '@/components/ui/input';
import { ScrollView } from '@/components/ui/scroll-view';
import { SafeAreaView } from '@/components/ui/safe-area-view';
import { KeyboardAvoidingView } from '@/components/ui/keyboard-avoiding-view';
import {
  Toast,
  ToastDescription,
  ToastTitle,
  useToast,
} from '@/components/ui/toast';
import { Focusable } from '@/src/components/Focusable';
import {
  WebViewScraper,
  type ExtractedStream,
} from '@/src/components/player/WebViewScraper';
import {
  DEFAULT_SCRAPER_TIMEOUT_SECONDS,
  normalizeUrl,
  type AddServerOptions,
  type PlaybackServer,
} from '@/src/hooks/useServers';
import { previewEmbedUrl } from '@/src/utils/streamUrl';
import { TV_FOCUS_BORDER_CLASSNAME } from '@/src/utils/tv';
import { useAppLanguage } from '@/src/hooks/useAppLanguage';

// A well-known, always-available TMDB movie used purely as a probe when
// testing a server — "Test" only needs to confirm the server's pattern +
// scraper pipeline resolves *a* stream, not any particular title. The title
// is included (not just the id) so patterns using a `{slug}` placeholder
// resolve to something real (e.g. "inception") instead of an empty string,
// and the IMDb id covers patterns using `{imdbId}`.
const TEST_TMDB_ID = 27205;
const TEST_IMDB_ID = 'tt1375666';
const TEST_TITLE = 'Inception';

// `0` = no timeout (wait indefinitely — e.g. to manually solve a captcha via
// the Debug video player in Settings). Independent of that toggle; see
// `WebViewScraper.tsx` / `useServers.tsx`.
const SCRAPER_TIMEOUT_OPTIONS: { value: number; label: string }[] = [
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
  { value: 120, label: '120s' },
  { value: 180, label: '180s' },
  { value: 0, label: 'No timeout' },
];

interface ServerFormModalProps {
  visible: boolean;
  /** `null` = "Add custom server" mode with a blank form; otherwise prefills
   * and edits this server. */
  server: PlaybackServer | null;
  onSubmit: (name: string, url: string, options: AddServerOptions) => void;
  onClose: () => void;
}

/**
 * Full-screen modal for adding/editing a custom playback server. Self
 * contained — owns its own field state (seeded from `server` on open) and
 * its own draft-test flow (WebViewScraper + floating preview + toasts),
 * since testing a not-yet-saved draft only ever happens while this modal is
 * open. See the `flick-player-controls` skill for the sheet/dialog
 * conventions this borrows (hand-rolled RN `Modal`, no Gluestack
 * Modal/Actionsheet exists in this codebase).
 */
export const ServerFormModal = ({
  visible,
  server,
  onSubmit,
  onClose,
}: ServerFormModalProps) => {
  const toast = useToast();
  const { t, isRTL } = useAppLanguage();
  const isEditing = server != null;

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [movieUrlPattern, setMovieUrlPattern] = useState('');
  const [tvUrlPattern, setTvUrlPattern] = useState('');
  const [movieTypeLabel, setMovieTypeLabel] = useState('');
  const [tvTypeLabel, setTvTypeLabel] = useState('');
  const [scraperTimeoutSeconds, setScraperTimeoutSeconds] = useState(
    DEFAULT_SCRAPER_TIMEOUT_SECONDS,
  );

  // Seed the form fresh every time the modal opens — either blank (add) or
  // from the server being edited.
  useEffect(() => {
    if (!visible) return;
    setName(server?.name ?? '');
    setUrl(server?.url ?? '');
    setMovieUrlPattern(server?.movieUrlPattern ?? '');
    setTvUrlPattern(server?.tvUrlPattern ?? '');
    setMovieTypeLabel(server?.movieTypeLabel ?? '');
    setTvTypeLabel(server?.tvTypeLabel ?? '');
    setScraperTimeoutSeconds(
      server?.scraperTimeoutSeconds ?? DEFAULT_SCRAPER_TIMEOUT_SECONDS,
    );
  }, [visible, server]);

  const canSubmit = name.trim().length > 0 && url.trim().length > 0;

  // Draft testing — a single hidden/floating WebViewScraper probing the
  // in-progress (unsaved) form values.
  const [testing, setTesting] = useState(false);
  const [testTarget, setTestTarget] = useState<PlaybackServer | null>(null);
  const canTest = url.trim().length > 0 && !testing;

  const finishTest = useCallback(() => {
    setTesting(false);
    setTestTarget(null);
  }, []);

  const runTest = useCallback(() => {
    if (testing) return;
    setTesting(true);
    setTestTarget({
      id: '__draft__',
      name: name.trim() || t('newServer'),
      url: normalizeUrl(url),
      movieUrlPattern: movieUrlPattern || undefined,
      tvUrlPattern: tvUrlPattern || undefined,
      movieTypeLabel: movieTypeLabel || undefined,
      tvTypeLabel: tvTypeLabel || undefined,
      scraperTimeoutSeconds,
    });
  }, [
    testing,
    name,
    url,
    movieUrlPattern,
    tvUrlPattern,
    movieTypeLabel,
    tvTypeLabel,
    scraperTimeoutSeconds,
    t,
  ]);

  const onTestSuccess = useCallback(
    (_data: ExtractedStream) => {
      const label = testTarget?.name ?? t('serverLabel');
      finishTest();
      toast.show({
        placement: 'top',
        duration: 3500,
        render: ({ id }) => (
          <Toast nativeID={id} action="success" variant="solid">
            <ToastTitle>{`${label} ${t('serverWorks')}`}</ToastTitle>
            <ToastDescription>
              {t('testStreamResolved')}
            </ToastDescription>
          </Toast>
        ),
      });
    },
    [testTarget, finishTest, toast, t],
  );

  const onTestError = useCallback(
    (message: string) => {
      const label = testTarget?.name ?? t('serverLabel');
      finishTest();
      toast.show({
        placement: 'top',
        duration: 4500,
        render: ({ id }) => (
          <Toast nativeID={id} action="error" variant="solid">
            <ToastTitle>{`${label} ${t('serverTestFailed')}`}</ToastTitle>
            <ToastDescription>{message}</ToastDescription>
          </Toast>
        ),
      });
    },
    [testTarget, finishTest, toast, t],
  );

  const draftServerConfig = {
    url,
    movieUrlPattern: movieUrlPattern || undefined,
    tvUrlPattern: tvUrlPattern || undefined,
    movieTypeLabel: movieTypeLabel || undefined,
    tvTypeLabel: tvTypeLabel || undefined,
  };
  const draftMoviePreview = previewEmbedUrl(draftServerConfig, 'movie');
  const draftTvPreview = previewEmbedUrl(draftServerConfig, 'tv');

  const handleClose = () => {
    finishTest();
    onClose();
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit(name, url, {
      movieUrlPattern,
      tvUrlPattern,
      movieTypeLabel,
      tvTypeLabel,
      scraperTimeoutSeconds,
    });
    finishTest();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.flex1}>
        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Box className="flex-1 bg-background">
            <HStack className={`items-center justify-between px-4 py-3 ${isRTL ? "flex-row-reverse" : ""}`}>
              <Heading size="xl" bold className="text-foreground">
                {isEditing ? t('editServer') : t('addServerTitle')}
              </Heading>
              <Focusable
                onPress={handleClose}
                hitSlop={12}
                className="rounded-full p-1"
                focusedClassName={TV_FOCUS_BORDER_CLASSNAME}
              >
                <Icon as={X} size="lg" className="text-foreground" />
              </Focusable>
            </HStack>

            <ScrollView
              className="flex-1 px-4"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 40 }}
            >
              <Text size="sm" className="mb-4 text-muted-foreground">
                {t('serverPatternIntro')}
                {'  '}
                <Text size="sm" className="text-foreground">
                  {'{url}/{type}/{tmdbId}'}
                </Text>
                {'  '}
                {t('serverPatternMovies')}
                {'  '}
                <Text size="sm" className="text-foreground">
                  {'{url}/{type}/{tmdbId}/{season}/{episode}'}
                </Text>
                {'  '}
                {t('serverPatternTv')}
              </Text>

              <VStack space="md" className="pb-10">
                <Input className="h-12 rounded-md bg-card">
                  <InputField
                    placeholder={t("serverNamePlaceholder")}
                    value={name}
                    onChangeText={setName}
                    autoCorrect={false}
                    autoCapitalize="words"
                    className="text-foreground"
                  />
                </Input>
                <Input className="h-12 rounded-md bg-card">
                  <InputField
                    placeholder={t("baseUrlPlaceholder")}
                    value={url}
                    onChangeText={setUrl}
                    autoCorrect={false}
                    autoCapitalize="none"
                    keyboardType="url"
                    className="text-foreground"
                  />
                </Input>

                <VStack space="xs">
                  <Input className="h-12 rounded-md bg-card">
                    <InputField
                      placeholder={t("movieUrlPatternPlaceholder")}
                      value={movieUrlPattern}
                      onChangeText={setMovieUrlPattern}
                      autoCorrect={false}
                      autoCapitalize="none"
                      keyboardType="url"
                      className="text-foreground"
                    />
                  </Input>
                  <Input className="h-12 rounded-md bg-card">
                    <InputField
                      placeholder={t("tvUrlPatternPlaceholder")}
                      value={tvUrlPattern}
                      onChangeText={setTvUrlPattern}
                      autoCorrect={false}
                      autoCapitalize="none"
                      keyboardType="url"
                      className="text-foreground"
                    />
                  </Input>
                  <Text size="xs" className="text-muted-foreground">
                    {t('leavePatternBlank')} {t('placeholdersLabel')}
                    {' '}
                    {'{url}'} {'{type}'} {'{tmdbId}'} {'{imdbId}'} {'{slug}'}{' '}
                    {'{season}'} {'{episode}'}
                    {'  '}(
                    {'{slug}'} {t('slugExplanation')}
                    {' '}
                    <Text size="xs" className="text-foreground">
                      disclosure-day
                    </Text>
                    ; {t('tvPatternExplanation')})
                  </Text>
                </VStack>

                <HStack space="sm" className={isRTL ? "flex-row-reverse" : ""}>
                  <VStack space="xs" className="flex-1">
                    <Input className="h-12 rounded-md bg-card">
                      <InputField
                        placeholder={t("movieTypePlaceholder")}
                        value={movieTypeLabel}
                        onChangeText={setMovieTypeLabel}
                        autoCorrect={false}
                        autoCapitalize="none"
                        className="text-foreground"
                      />
                    </Input>
                  </VStack>
                  <VStack space="xs" className="flex-1">
                    <Input className="h-12 rounded-md bg-card">
                      <InputField
                        placeholder={t("tvTypePlaceholder")}
                        value={tvTypeLabel}
                        onChangeText={setTvTypeLabel}
                        autoCorrect={false}
                        autoCapitalize="none"
                        className="text-foreground"
                      />
                    </Input>
                  </VStack>
                </HStack>
                <Text size="xs" className="-mt-2 text-muted-foreground">
                  {t('serverTypeHelp')}
                  {' '}
                  <Text size="xs" className="text-foreground">
                    movie
                  </Text>
                  {' / '}
                  <Text size="xs" className="text-foreground">
                    tv
                  </Text>
                  {' '}
                 
                </Text>

                <VStack space="xs">
                  <Text size="xs" className="text-muted-foreground">
                    {t('scraperTimeout')}
                  </Text>
                  <Box className="flex-row flex-wrap" style={{ gap: 8 }}>
                    {SCRAPER_TIMEOUT_OPTIONS.map((opt) => {
                      const active = scraperTimeoutSeconds === opt.value;
                      return (
                        <Button
                          key={opt.value}
                          size="sm"
                          variant={active ? 'default' : 'outline'}
                          onPress={() => setScraperTimeoutSeconds(opt.value)}
                        >
                          <ButtonText
                            className={
                              active
                                ? 'text-primary-foreground'
                                : 'text-foreground'
                            }
                          >
                            {opt.value === 0 ? t('noTimeout') : opt.label}
                          </ButtonText>
                        </Button>
                      );
                    })}
                  </Box>
                  <Text size="xs" className="text-muted-foreground">
                    {t('scraperTimeoutHelp')}
                  </Text>
                </VStack>

                <VStack space="xs">
                  <Text size="xs" className="text-muted-foreground">
                    {t('movieResolvesTo')} {draftMoviePreview}
                  </Text>
                  <Text size="xs" className="text-muted-foreground">
                    {t('tvResolvesTo')} {draftTvPreview}
                  </Text>
                </VStack>

                <HStack space="sm">
                  <Button
                    className="flex-1 bg-primary"
                    onPress={handleSubmit}
                    isDisabled={!canSubmit}
                  >
                    <ButtonIcon
                      as={isEditing ? Check : Plus}
                      className="text-primary-foreground"
                    />
                    <ButtonText className="text-primary-foreground">
                      {isEditing ? t('saveChanges') : t('addServerAction')}
                    </ButtonText>
                  </Button>
                  <Button
                    variant="outline"
                    onPress={testing ? finishTest : runTest}
                    isDisabled={testing ? false : !canTest}
                  >
                    {testing ? (
                      <>
                        <Spinner size="small" color="#E50914" />
                        <ButtonText className="text-foreground">
                          {t('cancelAction')}
                        </ButtonText>
                      </>
                    ) : (
                      <>
                        <ButtonIcon
                          as={FlaskConical}
                          className="text-foreground"
                        />
                        <ButtonText className="text-foreground">
                          {t('testAction')}
                        </ButtonText>
                      </>
                    )}
                  </Button>
                </HStack>
              </VStack>
            </ScrollView>
          </Box>
        </KeyboardAvoidingView>

        {/* Small floating preview of the scraper WebView while a test is
            running — visible (and interactive, in case a challenge needs
            solving) instead of fully offscreen, so there's clear feedback
            that something is actually happening. Torn down as soon as the
            test resolves or errors. Only ever probes the movie path (see
            TEST_TMDB_ID above); that's enough to confirm the base URL,
            custom pattern, and scraper pipeline all work end-to-end. */}
        {testTarget && (
          <Box className="absolute bottom-6 right-4 h-56 w-40 overflow-hidden rounded-lg border-2 border-primary bg-black">
            <WebViewScraper
              server={testTarget}
              tmdbId={TEST_TMDB_ID}
              imdbId={TEST_IMDB_ID}
              type="movie"
              title={TEST_TITLE}
              onDataExtracted={onTestSuccess}
              onError={onTestError}
              timeoutSeconds={testTarget.scraperTimeoutSeconds}
              previewStyle={StyleSheet.absoluteFill}
            />
            <HStack
              space="xs"
              className={`absolute inset-x-0 bottom-0 items-center justify-between bg-black/70 px-2 py-1 ${isRTL ? "flex-row-reverse" : ""}`}
            >
              <Text
                size="2xs"
                className="flex-1 text-foreground"
                numberOfLines={1}
              >
                {t('testingLabel')} {testTarget.name}…
              </Text>
              <Focusable
                onPress={finishTest}
                hitSlop={8}
                className="rounded-full"
                focusedClassName={TV_FOCUS_BORDER_CLASSNAME}
              >
                <Text size="2xs" bold className="text-primary">
                  Cancel
                </Text>
              </Focusable>
            </HStack>
          </Box>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
});
