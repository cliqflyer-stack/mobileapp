import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { createThemedStyles, aiHome, aiTransitionMotion, radii, spacing } from '../../theme';
import { useReduceMotion } from '../../hooks/useReduceMotion';

const { results } = aiHome;

/** Placeholder cards while the search runs. Pulses gently, or stays still with reduce motion. */
export const AiResultsSkeleton: React.FC = () => {
  const styles = useStyles();
  const reduceMotion = useReduceMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withTiming(1, { duration: aiTransitionMotion.skeletonPulse, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [reduceMotion, pulse]);

  const style = useAnimatedStyle(() => ({ opacity: 1 - pulse.value * aiTransitionMotion.skeletonDepth }));

  return (
    <Animated.View
      style={style}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Finding the best prices"
      accessibilityLiveRegion="polite"
    >
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.card}>
          <View style={styles.row}>
            <View style={styles.thumb} />
            <View style={styles.lines}>
              <View style={[styles.line, styles.lineLong]} />
              <View style={[styles.line, styles.lineShort]} />
              <View style={[styles.line, styles.linePrice]} />
            </View>
          </View>
          <View style={styles.offer} />
        </View>
      ))}
    </Animated.View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  card: {
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  row: { flexDirection: 'row', gap: spacing.md },
  thumb: {
    width: results.thumb,
    height: results.thumb,
    borderRadius: results.thumbRadius,
    backgroundColor: colors.aiOfferBg,
  },
  lines: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  line: { height: spacing.md, borderRadius: radii.full, backgroundColor: colors.aiOfferBg },
  lineLong: { width: '80%' },
  lineShort: { width: '50%' },
  linePrice: { width: '35%', height: spacing.xl },
  offer: {
    height: results.buttonHeight,
    marginTop: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.aiOfferBg,
  },
}));
