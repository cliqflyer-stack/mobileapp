import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { aiHome, useTheme } from '../../theme';

const SIZE = aiHome.results.art;

/**
 * Vector for "nothing found": an empty basket with a question mark, a magnifier and a few
 * sparkles. Drawn on a 160 grid so it stays sharp at any size. Decorative, so hidden from
 * screen readers; the text next to it says everything.
 */
export const AiEmptyArt: React.FC<{ size?: number }> = ({ size = SIZE }) => {
                                                         const { colors } = useTheme();
                                                         return (
  <Svg
    width={size}
    height={size}
    viewBox="0 0 160 160"
    aria-hidden
  >
    <Circle cx={80} cy={84} r={66} fill={colors.aiChip} opacity={0.45} />
    {/* Basket handle and body */}
    <Path
      d="M52 70 C52 44 108 44 108 70"
      stroke={colors.aiInk}
      strokeWidth={5}
      strokeLinecap="round"
      fill="none"
    />
    <Path
      d="M36 70 H124 L114 120 Q113 126 107 126 H53 Q47 126 46 120 Z"
      fill={colors.surfaceWhite}
      stroke={colors.aiInk}
      strokeWidth={5}
      strokeLinejoin="round"
    />
    <Line x1={62} y1={84} x2={65} y2={112} stroke={colors.aiChip} strokeWidth={5} strokeLinecap="round" />
    <Line x1={98} y1={84} x2={95} y2={112} stroke={colors.aiChip} strokeWidth={5} strokeLinecap="round" />
    {/* Question mark */}
    <Path
      d="M72 92 Q72 82 80 82 Q89 82 89 90 Q89 96 83 99 Q80 101 80 106"
      stroke={colors.aiInk}
      strokeWidth={5}
      strokeLinecap="round"
      fill="none"
    />
    <Circle cx={80} cy={116} r={3.2} fill={colors.aiInk} />
    {/* Magnifier */}
    <Circle
      cx={118}
      cy={112}
      r={17}
      fill={colors.surfaceWhite}
      fillOpacity={0.85}
      stroke={colors.aiButton}
      strokeWidth={5}
    />
    <Line
      x1={130}
      y1={125}
      x2={142}
      y2={138}
      stroke={colors.aiButton}
      strokeWidth={7}
      strokeLinecap="round"
    />
    {/* Sparkles */}
    <Rect
      x={30}
      y={34}
      width={9}
      height={9}
      rx={2}
      fill={colors.accentLime}
      transform="rotate(45 34.5 38.5)"
    />
    <Rect
      x={128}
      y={36}
      width={7}
      height={7}
      rx={1.5}
      fill={colors.accentLime}
      transform="rotate(45 131.5 39.5)"
    />
    <Circle cx={22} cy={96} r={3} fill={colors.accentLime} />
  </Svg>
);
                                                       };
