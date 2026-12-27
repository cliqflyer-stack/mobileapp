import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StoreFlyer } from '../../data/flyerData';
import { createThemedStyles, flyerSwipeMotion, iconSizes, radii, settings, shadows, spacing, useTheme } from '../../theme';
import { Icon } from '../ui/Icon';

/**
 * How a flyer takes part in the swipe. Flyers have fixed places in a row, counted from the one the
 * visit began with (0), so nothing moves when the rest of the row loads around it.
 */
export interface FlyerSwipe {
  /** The place in view, in between two while swiping. */
  position: SharedValue<number>;
  /** The place the row rests at, or is sliding to. */
  target: SharedValue<number>;
  first: number;
  last: number;
  /** From one flyer to the next, in points. */
  distance: number;
  /** The shopper let go and the row is sliding to this place, which may be where it was. */
  onTurn: (place: number) => void;
  /** Slides to the next (1) or previous (-1) flyer. */
  step: (by: 1 | -1) => void;
}

interface FlyerPagerProps {
  /** In swiping order. Always has the current flyer in it. */
  flyers: readonly StoreFlyer[];
  currentId: string;
  onChange: (flyerId: string) => void;
  /** Draws a flyer. `swipe` is undefined when there is only one. */
  renderPage: (flyer: StoreFlyer, active: boolean, swipe?: FlyerSwipe) => React.ReactNode;
  /** Hides the dots and arrows, as while a sheet covers them. */
  controlsHidden?: boolean;
}

/** What the dots and arrows cover, above the safe area. */
export const PAGER_CONTROLS_SPACE = settings.touch + spacing.sm;
/** Between two flyers while swiping. */
const PAGE_GAP = spacing.lg;
const DOT = 8;
const DOT_STEP = 14;
const MAX_DOTS = 7;

const SwipeDot: React.FC<{ index: number; position: SharedValue<number>; origin: number }> = ({
  index,
  position,
  origin,
}) => {
  const styles = useStyles();
  const look = useAnimatedStyle(() => {
    const away = Math.abs(index - origin - position.value);
    return {
      opacity: interpolate(away, [0, 1], [1, 0.35], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(away, [0, 1, 2, 4], [1, 0.75, 0.75, 0.45], Extrapolation.CLAMP) }],
    };
  });
  return <Animated.View style={[styles.dot, { left: index * DOT_STEP + (DOT_STEP - DOT) / 2 }, look]} />;
};

/** One dot a flyer. A long row shows a few at a time and slides along. */
const SwipeDots: React.FC<{ count: number; index: number; position: SharedValue<number>; origin: number }> = ({
  count,
  index,
  position,
  origin,
}) => {
  const styles = useStyles();
  const visible = Math.min(count, MAX_DOTS);
  const row = useAnimatedStyle(() => {
    const start = Math.max(0, Math.min(count - visible, position.value + origin - (visible - 1) / 2));
    return { transform: [{ translateX: -start * DOT_STEP }] };
  });
  // Those in view and the ones about to slide in.
  const from = Math.max(0, index - MAX_DOTS);
  const to = Math.min(count - 1, index + MAX_DOTS);
  return (
    <View
      style={[styles.dots, { width: visible * DOT_STEP }]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Flyer ${index + 1} of ${count}`}
    >
      <Animated.View style={[styles.dotRow, row]}>
        {Array.from({ length: to - from + 1 }, (_, i) => (
          <SwipeDot key={from + i} index={from + i} position={position} origin={origin} />
        ))}
      </Animated.View>
    </View>
  );
};

interface PageProps {
  place: number;
  position: SharedValue<number>;
  distance: number;
  active: boolean;
  children: React.ReactNode;
}

/**
 * Slides by itself: inside one long moving row, the current flyer would lie outside its parent's
 * frame, where VoiceOver does not look and Android may not deliver touches. A flyer sliding out still
 * takes touches, so that a quick second swipe is not lost.
 */
const Page: React.FC<PageProps> = ({ place, position, distance, active, children }) => {
  const styles = useStyles();
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: (place - position.value) * distance }] }));
  return (
    <Animated.View style={[styles.page, slide]} aria-hidden={!active}>
      {children}
    </Animated.View>
  );
};

/** Flyers side by side: the current one, with its neighbours ready on either side of it. */
export const FlyerPager: React.FC<FlyerPagerProps> = ({
  flyers,
  currentId,
  onChange,
  renderPage,
  controlsHidden = false,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const safeArea = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [openedId] = useState(currentId);
  const position = useSharedValue(0);
  const target = useSharedValue(0);
  // The place last passed to onChange. A quick swipe can come before the screen has drawn the one before.
  const asked = useSharedValue(0);

  const index = flyers.findIndex((f) => f.id === currentId);
  const origin = Math.max(0, flyers.findIndex((f) => f.id === openedId));
  const distance = width + PAGE_GAP;
  const previous = flyers[index - 1];
  const next = flyers[index + 1];

  const step = (by: 1 | -1) => {
    const place = target.get() + by;
    if (!flyers[place + origin]) return;
    target.set(place);
    position.set(withSpring(place, flyerSwipeMotion.spring));
    onTurn(place);
  };
  const onTurn = (place: number) => {
    const flyer = flyers[place + origin];
    if (!flyer || place === asked.get()) return;
    asked.set(place);
    onChange(flyer.id);
  };

  const arrow = (by: 1 | -1, flyer: StoreFlyer | undefined) => (
    <TouchableOpacity
      onPress={() => step(by)}
      disabled={!flyer}
      activeOpacity={0.7}
      style={[styles.arrow, !flyer && styles.arrowOff]}
      accessibilityRole="button"
      accessibilityLabel={`${by === 1 ? 'Next' : 'Previous'} flyer${flyer ? `, ${flyer.storeName}` : ''}`}
      accessibilityState={{ disabled: !flyer }}
    >
      <Icon name={by === 1 ? 'chevron-right' : 'chevron-left'} size={iconSizes.control} color={colors.primaryDark} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.window} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0
        ? flyers.slice(Math.max(0, index - 1), index + 2).map((flyer) => {
            const place = flyers.indexOf(flyer) - origin;
            const active = flyer.id === currentId;
            return (
              <Page key={flyer.id} place={place} position={position} distance={distance} active={active}>
                {renderPage(
                  flyer,
                  active,
                  flyers.length > 1
                    ? { position, target, first: -origin, last: flyers.length - 1 - origin, distance, onTurn, step }
                    : undefined,
                )}
              </Page>
            );
          })
        : null}

      {flyers.length > 1 && !controlsHidden ? (
        <Animated.View
          entering={FadeIn.duration(flyerSwipeMotion.controlsFade)}
          exiting={FadeOut.duration(flyerSwipeMotion.controlsFade)}
          style={[styles.controls, { bottom: safeArea.bottom + spacing.sm }]}
        >
          {arrow(-1, previous)}
          <SwipeDots count={flyers.length} index={index} position={position} origin={origin} />
          {arrow(1, next)}
        </Animated.View>
      ) : null}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  window: { flex: 1, overflow: 'hidden' },
  page: { ...StyleSheet.absoluteFill },
  controls: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.background,
    ...shadows.card,
  },
  arrow: { width: settings.touch, height: settings.touch, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.3 },
  dots: { height: DOT, overflow: 'hidden' },
  dotRow: { height: DOT },
  dot: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: radii.full,
    backgroundColor: colors.primaryDark,
  },
}));
