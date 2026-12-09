import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppLanguage } from '@/src/hooks/useAppLanguage';
import { ArrowLeft } from 'lucide-react-native';
import { Box } from '@/components/ui/box';
import { VStack } from '@/components/ui/vstack';
import { HStack } from '@/components/ui/hstack';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ScrollView } from '@/components/ui/scroll-view';
import { Focusable } from '@/src/components/Focusable';
import { TV_FOCUS_BORDER_CLASSNAME } from '@/src/utils/tv';

export const DisclaimerScreen = () => {
  const { t, isRTL } = useAppLanguage();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  return (
    <Box className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <HStack space="md" className="items-center px-4 py-3" style={{ flexDirection: isRTL ? "row-reverse" : "row" }}>
        <Focusable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          className="rounded-full"
          focusedClassName={TV_FOCUS_BORDER_CLASSNAME}
        >
          <Icon as={ArrowLeft} size="xl" className="text-foreground" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
        </Focusable>
        <Heading size="xl" bold className="text-foreground">
          {t('disclaimer')}
        </Heading>
      </HStack>

      <ScrollView className="flex-1 px-4">
        <VStack space="lg" className="pb-10">
          <Section title={t('noHostedContent')}>
            <Text className="text-muted-foreground">
              {t('hostedContentBody')}
            </Text>
          </Section>

          <Section title={t('thirdPartyServers')}>
            <Text className="text-muted-foreground">
              {t('thirdPartyBody')}
            </Text>
          </Section>

          <Section title={t('copyright')}>
            <Text className="text-muted-foreground">
              {t('copyrightBody')}
            </Text>
          </Section>

          <Section title={t('responsibleUse')}>
            <Text className="text-muted-foreground">
              {t('responsibleBody')}
            </Text>
          </Section>

          <Section title={t('noWarranty')}>
            <Text className="text-muted-foreground">
              {t('warrantyBody')}
            </Text>
          </Section>
        </VStack>
      </ScrollView>
    </Box>
  );
};

const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <VStack space="sm">
    <Heading size="sm" className="text-foreground">
      {title}
    </Heading>
    {children}
  </VStack>
);
