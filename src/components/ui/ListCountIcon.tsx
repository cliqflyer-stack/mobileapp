import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { aiHome, createThemedStyles, fontFamilies, listCountMotion, radii, spacing } from '../../theme';
import { ThemedSvgXml } from './ThemedSvgXml';

const { notes, type } = aiHome.results;
const ICON = { width: 21.7, height: 21.8 };

/** Not in Lucide: the tick circle, from the Figma SVG export (node 67:955). */
const tickCircle =
  '<svg preserveAspectRatio="none" overflow="visible" width="21.6847" height="21.8242" viewBox="0 0 21.6847 21.8242" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="notes"><path id="Vector" d="M20.5305 10.0059V10.9178C20.5293 13.0552 19.8474 15.135 18.5866 16.847C17.3257 18.559 15.5534 19.8114 13.534 20.4174C11.5147 21.0235 9.35637 20.9507 7.38107 20.2099C5.40577 19.4692 3.71928 18.1002 2.57314 16.307C1.427 14.5139 0.882613 12.3927 1.02117 10.2599C1.15972 8.12708 1.9738 6.09685 3.34198 4.472C4.71016 2.84716 6.55914 1.71477 8.61317 1.24371C10.6672 0.772652 12.8162 0.988167 14.7397 1.85812" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="#123D38"/><path id="Vector_2" d="M20.6847 2.78986L10.9194 12.7119L7.98986 9.73824" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke="#123D38"/></g></svg>';

const { popScale, popDuration, settle, leaveDuration, ringScale, ringOpacity, ringDuration } = listCountMotion;

/**
 * The shopping list's icon in a header, with the number of items on its corner. When that
 * number changes it pops and sends out a ring, so the eye catches it. At zero the badge shrinks away.
 */
export const ListCountIcon: React.FC<{ count: number }> = ({ count }) => {
  const styles = useStyles();
  const reduceMotion = useReduceMotion();
  const scale = useSharedValue(count > 0 ? 1 : 0);
  /** 0 = the ring has just left the badge, 1 = it has faded out. */
  const ring = useSharedValue(1);
  const previous = useRef(count);

  useEffect(() => {
    if (count === previous.current) return;
    previous.current = count;
    const resting = count > 0 ? 1 : 0;
    ring.set(0);
    ring.set(withTiming(1, { duration: ringDuration, easing: Easing.out(Easing.quad) }));
    if (reduceMotion) {
      scale.set(resting);
      return;
    }
    scale.set(
      withSequence(
        withTiming(popScale, { duration: popDuration }),
        // A spring would swing past zero and show the badge upside down.
        resting === 0 ? withTiming(0, { duration: leaveDuration }) : withSpring(1, settle),
      ),
    );
  }, [count, reduceMotion, ring, scale]);

  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  // With reduce motion the ring stays one size and only fades.
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity * (1 - ring.get()),
    transform: [{ scale: reduceMotion ? popScale : 1 + (ringScale - 1) * ring.get() }],
  }));

  return (
    <View style={styles.box}>
      <View style={styles.icon}>
        <ThemedSvgXml xml={tickCircle} {...ICON} />
      </View>
      <View style={styles.corner}>
        <Animated.View style={[styles.ring, ringStyle]} />
        <Animated.View style={[styles.badge, badgeStyle]}>
          <Text style={styles.count} maxFontSizeMultiplier={1.2}>
            {count}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  // The badge sticks out above the icon: the margin keeps the icon itself level with its neighbours.
  box: {
    width: notes.width,
    height: notes.height,
    marginBottom: notes.height - ICON.height,
  },
  icon: { position: 'absolute', left: 0, bottom: 0 },
  corner: { position: 'absolute', top: 0, right: 0 },
  ring: { ...StyleSheet.absoluteFill, borderRadius: radii.full, backgroundColor: colors.brandRed },
  badge: {
    minWidth: notes.badge,
    height: notes.badge,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: colors.brandRed,
  },
  count: {
    fontFamily: fontFamilies.interExtraBold,
    fontSize: type.badge,
    color: colors.textOnBrand,
  },
}));
