import React from 'react';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { lists, useTheme } from '../../theme';

const LINES = [44, 70, 96];

/** One list between two people. Decorative: the text next to it says everything. */
export const ShareListArt: React.FC = () => {
  const { colors } = useTheme();
  const person = (cx: number, body: string, ink: string) => (
    <G>
      <Circle cx={cx} cy={62} r={15} fill={body} />
      <Path d={`M${cx - 28} 118 C${cx - 28} 74 ${cx + 28} 74 ${cx + 28} 118 Z`} fill={body} />
      <Circle cx={cx - 5} cy={60} r={1.8} fill={ink} />
      <Circle cx={cx + 5} cy={60} r={1.8} fill={ink} />
      <Path d={`M${cx - 5} 66 Q${cx} 71 ${cx + 5} 66`} stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
    </G>
  );
  return (
    <Svg width={lists.shareArt.width} height={lists.shareArt.height} viewBox="0 0 240 140" aria-hidden>
      <Path
        d="M30 74 C30 24 84 10 126 16 C176 8 216 40 212 80 C210 122 160 132 116 128 C66 134 30 118 30 74 Z"
        fill={colors.sageContainer}
      />
      {person(52, colors.accentLime, colors.textOnLime)}
      {person(188, colors.primary, colors.textInverse)}
      <Rect x={82} y={18} width={76} height={104} rx={12} fill={colors.surfaceWhite} stroke={colors.primaryDark} strokeWidth={2.5} />
      {LINES.map((y, i) => (
        <G key={y}>
          <Rect
            x={94}
            y={y - 7}
            width={14}
            height={14}
            rx={4}
            fill={i < 2 ? colors.accentLime : 'none'}
            stroke={colors.primaryDark}
            strokeWidth={2}
          />
          {i < 2 ? (
            <Path d={`M97.5 ${y} l2.8 3 l5 -6`} stroke={colors.textOnLime} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : null}
          <Line x1={116} y1={y} x2={i === 1 ? 138 : 146} y2={y} stroke={colors.textMuted} strokeWidth={3} strokeLinecap="round" />
        </G>
      ))}
    </Svg>
  );
};
