import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tourSteps } from '../../data/tourSteps';
import { useInterFonts } from '../../hooks/useInterFonts';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { createThemedStyles, radii, shadows, spacing, tour, tourMotion } from '../../theme';
import { Button } from '../ui/Button';
import { useTabBarClearance } from '../ui/FloatingTabBar';
import { placeTour, type Box } from './placement';
import { useTourTargets } from './TourTargets';

interface AppTourProps {
  /** A location has been chosen, so the last step only shows where to change it. */
  hasLocation: boolean;
  /** Skipped, or finished. */
  onFinish: () => void;
  onChooseLocation: () => void;
}

const MOVE = { duration: tourMotion.moveDuration, easing: Easing.bezier(...tourMotion.easing) };

/**
 * The first-time tour: dims Explore and lights up one part of it at a time, with a card that says
 * what it is for. Taps outside the card do nothing, so a stray one can't end the tour.
 */
export const AppTour: React.FC<AppTourProps> = ({ hasLocation, onFinish, onChooseLocation }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarClearance();
  const reduceMotion = useReduceMotion();
  const largeText = useWindowDimensions().fontScale > 1.3;
  const targets = useTourTargets();
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const words = useRef<React.ComponentRef<typeof View>>(null);

  const [index, setIndex] = useState(0);
  const [settled, setSettled] = useState(false);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [measured, setMeasured] = useState<{ index: number; box: Box | null } | null>(null);

  const steps = tourSteps(hasLocation);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  const offersLocation = isLast && !hasLocation;

  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), tourMotion.settle);
    return () => clearTimeout(timer);
  }, []);

  // Again whenever the page moves under the tour, as it does when the flyers arrive.
  useEffect(() => {
    if (!settled || !area) return;
    let active = true;
    const measure = () => {
      void targets.measure(step.target, root).then((box) => {
        if (active) setMeasured({ index, box });
      });
    };
    measure();
    const stop = targets.onMoved(measure);
    return () => {
      active = false;
      stop();
    };
  }, [settled, area, targets, step.target, index]);

  const top = insets.top + spacing.sm;
  const free = area ? area.height - top - bottom : 0;
  // Until the new step has been measured, everything stays where it was.
  const placement =
    area && cardHeight > 0 && measured?.index === index
      ? placeTour({ target: measured.box, cardHeight, area, top, bottom })
      : null;
  // Without a highlight the hole closes behind the card.
  const hole: Box | null =
    placement && area
      ? (placement.highlight ?? {
          x: area.width / 2,
          y: placement.cardTop + cardHeight / 2,
          width: 0,
          height: 0,
        })
      : null;
  /** Wide enough for the dimming to reach every edge from any place. */
  const reach = area ? Math.max(area.width, area.height) : 0;

  const placed = useRef(false);
  const opacity = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const cardTop = useSharedValue(0);

  const to = hole && placement ? [hole.x, hole.y, hole.width, hole.height, placement.cardTop].join() : null;
  useEffect(() => {
    if (!to) return;
    const next = to.split(',').map(Number);
    const still = reduceMotion || !placed.current;
    [x, y, width, height, cardTop].forEach((value, i) => {
      value.value = still ? next[i] : withTiming(next[i], MOVE);
    });
    if (!placed.current) {
      placed.current = true;
      opacity.value = reduceMotion ? 1 : withTiming(1, { duration: tourMotion.fadeIn });
    }
  }, [to, reduceMotion, opacity, x, y, width, height, cardTop]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const holeStyle = useAnimatedStyle(() => ({
    left: x.value - reach,
    top: y.value - reach,
    width: width.value + 2 * reach,
    height: height.value + 2 * reach,
  }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: width.value > 0 ? 1 : 0 }));
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: cardTop.value }] }));

  // A screen reader goes to each new card.
  const isPlaced = placement !== null;
  useEffect(() => {
    const host = words.current;
    if (!isPlaced || !host) return;
    if (Platform.OS === 'web') host.focus();
    else AccessibilityInfo.sendAccessibilityEvent(host, 'focus');
  }, [isPlaced, index]);

  // Android's Back goes a step back, and from the first one leaves the tour.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index > 0) setIndex(index - 1);
      else onFinish();
      return true;
    });
    return () => sub.remove();
  }, [index, onFinish]);

  const next = () => setIndex((current) => Math.min(current + 1, steps.length - 1));

  return (
    <Animated.View style={[styles.root, fadeStyle]} accessibilityViewIsModal>
      <View
        ref={root}
        collapsable={false}
        style={StyleSheet.absoluteFill}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      />
      {/* The dimming is the border of a view whose empty middle is the highlight. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.dim, { borderWidth: reach, borderRadius: reach + radii.lg }, holeStyle]}
      >
        <Animated.View style={[styles.ring, ringStyle]} />
      </Animated.View>

      <Animated.View style={[styles.cardRow, cardStyle]} pointerEvents="box-none">
        <View
          style={[styles.card, free > 0 && { maxHeight: free * tour.cardShare }]}
          onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
        >
          <ScrollView style={styles.scroll} bounces={false}>
            <View
              ref={words}
              style={styles.words}
              accessible
              tabIndex={-1}
              accessibilityLabel={`${step.title}. ${step.text} Step ${index + 1} of ${steps.length}`}
            >
              <Text style={[styles.count, fonts.semiBold]}>
                {index + 1} of {steps.length}
              </Text>
              <Text style={[styles.title, fonts.bold]}>{step.title}</Text>
              <Text style={[styles.text, fonts.regular]}>{step.text}</Text>
            </View>
          </ScrollView>
          <View style={[styles.actions, largeText && styles.actionsStacked]}>
            {isLast && !offersLocation ? null : (
              <Button
                variant="text"
                label={offersLocation ? 'Not now' : 'Skip'}
                accessibilityLabel={offersLocation ? 'Not now' : 'Skip the tour'}
                style={styles.quiet}
                textStyle={styles.actionText}
                onPress={onFinish}
              />
            )}
            <Button
              label={offersLocation ? 'Choose my location' : isLast ? 'Done' : 'Next'}
              style={largeText ? styles.main : styles.mainInRow}
              textStyle={styles.actionText}
              onPress={offersLocation ? onChooseLocation : isLast ? onFinish : next}
            />
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  root: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    // Over the app, under the launch splash.
    zIndex: 50,
    elevation: 50,
  },
  dim: {
    position: 'absolute',
    borderColor: colors.scrim,
  },
  ring: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderRadius: radii.lg,
    borderColor: colors.accentLime,
  },
  cardRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: tour.cardMargin,
  },
  card: {
    width: '100%',
    maxWidth: tour.cardMaxWidth,
    padding: spacing.xl,
    gap: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  // Only a screen reader or the tour itself puts the focus here.
  words: { gap: spacing.xs, outlineStyle: 'solid', outlineWidth: 0 },
  count: { fontSize: tour.type.count, color: colors.textSecondary },
  title: { fontSize: tour.type.title, color: colors.primaryDark },
  text: { fontSize: tour.type.body, lineHeight: tour.type.bodyLine, color: colors.textSecondary },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // One above the other, the main one first, so large words stay whole.
  actionsStacked: { flexDirection: 'column-reverse', alignItems: 'stretch' },
  quiet: { minWidth: tour.touch, minHeight: tour.touch },
  main: { minHeight: tour.touch, marginVertical: 0 },
  mainInRow: { flex: 1, minHeight: tour.touch, marginVertical: 0 },
  actionText: { fontSize: tour.type.action },
}));
