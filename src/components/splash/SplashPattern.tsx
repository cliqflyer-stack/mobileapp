import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '../../theme';

interface SplashPatternProps {
  /** 0 = hidden, 1 = fully drawn. */
  progress: SharedValue<number>;
}

// Drawn on a 540 x 960 canvas (9:16) and scaled to cover the screen, so the doodles keep their
// place relative to the edges. Traced from the reference video; nothing sits under the logo.
const STROKE = 8;

/**
 * Faint doodles on the splash background: rings, a dot, an outlined tilted box, an arc, a
 * squiggle and a small triangle. Decorative only, so it is hidden from screen readers.
 */
export const SplashPattern: React.FC<SplashPatternProps> = ({ progress }) => {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: progress.value }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width="100%" height="100%" viewBox="0 0 540 960" preserveAspectRatio="xMidYMid slice">
        <Circle cx={459} cy={24} r={20} stroke={colors.splashPattern} strokeWidth={STROKE} fill="none" />
        <Circle cx={219} cy={90} r={7.5} stroke={colors.splashPattern} strokeWidth={9} fill="none" />
        <Circle cx={555} cy={795} r={26} stroke={colors.splashPattern} strokeWidth={STROKE} fill="none" />
        <Path
          d="M28 237 L120 317 L33 402 L-15 359 L72 274"
          stroke={colors.splashPattern}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M84 768 C108 756 140 758 150 796"
          stroke={colors.splashPattern}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M303 734 C305 752 325 760 340 740 C352 722 375 724 380 748 C384 768 392 770 410 774 C428 780 428 805 428 826"
          stroke={colors.splashPattern}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M294 946 L312 936 L316 958 Z"
          fill={colors.splashPattern}
          stroke={colors.splashPattern}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
};
