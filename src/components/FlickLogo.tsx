import Svg, { Path } from 'react-native-svg';

export const FLIX_LOGO_VB_W = 876;
export const FLIX_LOGO_VB_H = 378;
const FILL = '#F70207';

const PATHS = [
  'M202,1 L1,1 L1,377 L75,362 L75,205 L77,203 L176,199 L176,139 L86,141 L75,139 L75,61 L77,59 L201,58Z',
  'M230,1 L228,5 L229,353 L317,344 L431,337 L431,269 L298,275 L297,1Z',
  'M456,1 L460,335 L538,335 L539,252 L535,1Z',
  'M872,1 L793,3 L729,112 L725,110 L682,21 L671,3 L587,4 L680,171 L679,176 L587,334 L588,337 L670,343 L726,243 L784,359 L875,376 L854,331 L773,174 L778,161Z',
];

interface FlixLogoProps {
  width: number;
  height: number;
}

export const FlixLogo = ({ width, height }: FlixLogoProps) => (
  <Svg width={width} height={height} viewBox={`0 0 ${FLIX_LOGO_VB_W} ${FLIX_LOGO_VB_H}`} accessibilityLabel="Flix">
    {PATHS.map((d) => <Path key={d.slice(0, 24)} d={d} fill={FILL} />)}
  </Svg>
);
