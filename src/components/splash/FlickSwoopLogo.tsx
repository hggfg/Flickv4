import { memo, useCallback, useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

export const LOGO_VB_W = 1704;
export const LOGO_VB_H = 789;
export const LOGO_WIDTH_RATIO = 0.35;
export const LOGO_MAX_WIDTH = 320;
export const WORD_REVEAL_MS = 900;
export const TOTAL_MS = 1200;

const FILL = '#E50914';
const PATHS = [
  'M332.408 0.5V113.857H126.586V331.953H288.06V445.311H126.586V761.917L126.176 761.992L66.0957 772.99L1.1123 787.987L0.5 788.129V0.5H332.408Z',
  'M494.292 0.5V586.475L683.475 577.001L684 576.975V693.45L683.552 693.497L378.552 725.497L378 725.556V0.5H494.292Z',
  'M842 0.5V686.5H730V0.5H842Z',
];

export const splashLogoSize = (windowWidth: number) => {
  const width = Math.min(windowWidth * LOGO_WIDTH_RATIO, LOGO_MAX_WIDTH);
  return { width, height: width * (LOGO_VB_H / LOGO_VB_W) };
};

interface FlixSwoopLogoProps {
  onDrawEnd: () => void;
}

export const FlixSwoopLogo = memo(function FlixSwoopLogo({ onDrawEnd }: FlixSwoopLogoProps) {
  const { width: windowWidth } = useWindowDimensions();
  const { width, height } = splashLogoSize(windowWidth);
  const progress = useSharedValue(0);
  const callbackRef = useRef(onDrawEnd);
  callbackRef.current = onDrawEnd;

  const finish = useCallback(() => callbackRef.current(), []);

  useEffect(() => {
    progress.value = withTiming(1, { duration: TOTAL_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(finish)();
    });
  }, [finish, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.92 + progress.value * 0.08 }],
  }));

  return (
    <Animated.View accessible accessibilityLabel="Flix" pointerEvents="none" style={[{ width, height }, animatedStyle]}>
      <Svg width={width} height={height} viewBox={`0 0 ${LOGO_VB_W} ${LOGO_VB_H}`}>
        {PATHS.map((d) => <Path key={d.slice(0, 24)} d={d} fill={FILL} />)}
        <Path d="M 1060 100 L 1450 690 M 1450 100 L 1060 690" stroke={FILL} strokeWidth={112} strokeLinecap="square" fill="none" />
      </Svg>
    </Animated.View>
  );
});
