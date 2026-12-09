import Svg, { Path } from 'react-native-svg';

export const FLIX_LOGO_VB_W = 1704;
export const FLIX_LOGO_VB_H = 789;
const FILL = '#E50914';

const PATHS = [
  'M332.408 0.5V113.857H126.586V331.953H288.06V445.311H126.586V761.917L126.176 761.992L66.0957 772.99L1.1123 787.987L0.5 788.129V0.5H332.408Z',
  'M494.292 0.5V586.475L683.475 577.001L684 576.975V693.45L683.552 693.497L378.552 725.497L378 725.556V0.5H494.292Z',
  'M842 0.5V686.5H730V0.5H842Z',
  'M923 144 L1077 16 L1607 646 L1453 774 Z M1607 144 L1453 16 L923 646 L1077 774 Z',
];

interface FlixLogoProps {
  width: number;
  height: number;
}

export const FlixLogo = ({ width, height }: FlixLogoProps) => (
  <Svg width={width} height={height} viewBox={`0 0 ${FLIX_LOGO_VB_W} ${FLIX_LOGO_VB_H}`} accessibilityLabel="Flix">
    {PATHS.map((d) => <Path key={d.slice(0, 24)} d={d} fill={FILL} />)}
    <Path d="M 1060 100 L 1450 690 M 1450 100 L 1060 690" stroke={FILL} strokeWidth={112} strokeLinecap="square" fill="none" />
  </Svg>
);
