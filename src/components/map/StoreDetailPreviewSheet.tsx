import React, { useEffect } from 'react';
import { Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { shortDate } from '../../data/dates';
import { createThemedStyles, iconSizes, mapSheetMotion, mapSizes, radii, spacing, useTheme } from '../../theme';
import { CachedImage } from '../ui/CachedImage';
import type { PlacedStore } from './types';

interface StoreDetailPreviewSheetProps {
  store: PlacedStore;
  /** Called once the sheet has left the screen. */
  onClose: () => void;
  /** The sheet's height, for keeping the map's own content clear of it. */
  onHeight: (height: number) => void;
  onViewFlyer: (flyerId: string) => void;
  onDirections: (store: PlacedStore) => void;
}

function endsLabel(validTo: string | null): string | null {
  if (!validTo) return null;
  return `Ends ${shortDate(validTo)}`;
}

const { slideDuration, easing, swipeSlop, closeShare, closeVelocity } = mapSheetMotion;
/** A click within this many milliseconds of a swipe belongs to the swipe. */
const SWIPE_CLICK_MS = 100;
const SLIDE = { duration: slideDuration, easing: Easing.bezier(...easing) };

/**
 * A store's details over the bottom of the map. Swiping down anywhere on it, or its close button,
 * closes it.
 *
 * Needs a GestureHandlerRootView around it that does not move with the sheet: Android measures the
 * drag from that view.
 */
export const StoreDetailPreviewSheet: React.FC<StoreDetailPreviewSheetProps> = ({
  store,
  onClose,
  onHeight,
  onViewFlyer,
  onDirections,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  /** Points below its resting place. Off the screen until the first layout gives the height. */
  const offset = useSharedValue(useWindowDimensions().height);
  const height = useSharedValue(0);
  /** True during a swipe and just after it. */
  const swiping = useSharedValue(false);

  // Another store picked while the sheet was leaving brings it back.
  useEffect(() => {
    if (height.get() > 0) offset.set(withTiming(0, SLIDE));
  }, [store.id, height, offset]);

  const measure = (next: number) => {
    if (height.get() === 0) {
      offset.set(next);
      offset.set(reduceMotion ? 0 : withTiming(0, SLIDE));
    }
    height.set(next);
    onHeight(next);
  };

  const slideOut = () => {
    'worklet';
    offset.set(
      withTiming(height.get(), SLIDE, (finished) => {
        if (finished) scheduleOnRN(onClose);
      }),
    );
  };
  const close = reduceMotion ? onClose : slideOut;

  const endSwipe = () => {
    setTimeout(() => swiping.set(false), SWIPE_CLICK_MS);
  };

  const pan = usePanGesture({
    // Downward only; a tap or a sideways move is left to the buttons.
    activeOffsetY: swipeSlop,
    failOffsetY: -swipeSlop,
    failOffsetX: [-swipeSlop * 2, swipeSlop * 2],
    onActivate: () => {
      'worklet';
      swiping.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      // With reduce motion nothing follows the finger, but a long enough swipe still closes.
      if (!reduceMotion) offset.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(endSwipe);
      const far = event.translationY > height.get() * closeShare;
      const flung = event.velocityY > closeVelocity && event.translationY > swipeSlop;
      if (!event.canceled && (far || flung)) {
        if (reduceMotion) scheduleOnRN(onClose);
        else slideOut();
      } else {
        offset.set(withTiming(0, SLIDE));
      }
    },
  });
  /** On web, letting go of a swipe that began on a button also clicks it. That click is dropped. */
  const unlessSwiped = (action: () => void) => () => {
    if (!swiping.get()) action();
  };
  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  const { flyer } = store;
  const where = [store.distance ? `${store.distance} away` : null, store.city].filter(Boolean).join(' · ');
  const deals = flyer && flyer.dealCount > 0 ? `${flyer.dealCount} ${flyer.dealCount === 1 ? 'deal' : 'deals'}` : null;
  const flyerMeta = flyer ? [endsLabel(flyer.validTo), deals].filter(Boolean).join(' · ') : '';

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.lg }, slideStyle]}
        onLayout={(event) => measure(event.nativeEvent.layout.height)}
      >
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={[styles.logo, { backgroundColor: store.logoBg }]}>
            <Text
              style={[styles.initial, fonts.extraBold, { color: store.logoColor }]}
              numberOfLines={1}
              allowFontScaling={false}
            >
              {store.initial.slice(0, 4)}
            </Text>
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.name, fonts.bold]} numberOfLines={2} accessibilityRole="header">
              {store.name}
            </Text>
            <Text style={[styles.muted, fonts.regular]}>{where}</Text>
          </View>
          <TouchableOpacity
            onPress={unlessSwiped(close)}
            activeOpacity={0.7}
            style={styles.close}
            accessibilityRole="button"
            accessibilityLabel="Close store details"
          >
            <View style={styles.closeDisc}>
              <Icon name="x" size={iconSizes.small} />
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.addressRow}>
          <Text style={[styles.address, fonts.regular]} numberOfLines={2}>
            {[store.address, store.postalCode].filter(Boolean).join(', ')}
          </Text>
          <TouchableOpacity
            onPress={unlessSwiped(() => onDirections(store))}
            activeOpacity={0.7}
            style={styles.directions}
            accessibilityRole="button"
            accessibilityLabel={`Directions to ${store.name}`}
          >
            <Icon name="navigation" size={iconSizes.inline} color={colors.primary} />
            <Text style={[styles.directionsText, fonts.semiBold]}>Directions</Text>
          </TouchableOpacity>
        </View>

        {flyer ? (
          <>
            <View style={styles.flyer}>
              {/* Not draggable, or a browser would drag the picture instead of the sheet. */}
              <CachedImage source={{ uri: flyer.imageUrl }} style={styles.thumbnail} contentFit="cover" draggable={false} />
              <View style={styles.flyerText}>
                <Text style={[styles.eyebrow, fonts.semiBold]}>CURRENT FLYER</Text>
                <Text style={[styles.flyerTitle, fonts.bold]} numberOfLines={2}>
                  {flyer.title}
                </Text>
                {flyerMeta ? (
                  <Text style={[styles.muted, fonts.regular]} numberOfLines={2}>
                    {flyerMeta}
                  </Text>
                ) : null}
              </View>
            </View>
            <TouchableOpacity
              style={styles.cta}
              onPress={unlessSwiped(() => onViewFlyer(flyer.id))}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`View flyer and deals for ${store.name}`}
            >
              <Text style={[styles.ctaText, fonts.semiBold]}>View flyer & deals</Text>
              <Icon name="arrow-right" color={colors.accentOnFill} />
            </TouchableOpacity>
          </>
        ) : (
          <Text style={[styles.noFlyer, fonts.regular]}>No current flyer for this store. Check back soon.</Text>
        )}
      </Animated.View>
    </GestureDetector>
  );
};

const useStyles = createThemedStyles((colors) => ({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.sm,
    paddingHorizontal: mapSizes.gutter,
    gap: spacing.lg,
    borderTopLeftRadius: mapSizes.sheetRadius,
    borderTopRightRadius: mapSizes.sheetRadius,
    backgroundColor: colors.background,
  },
  handle: {
    alignSelf: 'center',
    ...mapSizes.handle,
    borderRadius: radii.full,
    backgroundColor: colors.sheetHandle,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: {
    width: mapSizes.touch,
    height: mapSizes.touch,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: mapSizes.type.body },
  headerText: { flex: 1, gap: spacing.xs },
  name: { fontSize: mapSizes.type.store, letterSpacing: -0.4, color: colors.primaryDark },
  muted: { fontSize: mapSizes.type.small, color: colors.textMutedDark },
  // Lines the disc, not its touch area, up with the page margin.
  close: {
    width: mapSizes.touch,
    height: mapSizes.touch,
    marginRight: (mapSizes.closeDisc - mapSizes.touch) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeDisc: {
    width: mapSizes.closeDisc,
    height: mapSizes.closeDisc,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageContainer,
  },
  // The 44pt touch area of Directions already leaves space above and below.
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: -spacing.md },
  address: { flex: 1, fontSize: mapSizes.type.small, color: colors.textMutedDark },
  directions: { minHeight: mapSizes.touch, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  directionsText: { fontSize: mapSizes.type.small, color: colors.primary },
  flyer: {
    flexDirection: 'row',
    minHeight: mapSizes.flyer.height,
    overflow: 'hidden',
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  thumbnail: { width: mapSizes.flyer.imageWidth, alignSelf: 'stretch', backgroundColor: colors.borderSubtle },
  flyerText: { flex: 1, justifyContent: 'center', gap: spacing.xs, padding: spacing.sm },
  eyebrow: { fontSize: mapSizes.type.tiny, color: colors.primary },
  flyerTitle: { fontSize: mapSizes.type.field, color: colors.primaryDark },
  cta: {
    minHeight: mapSizes.actionHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
  },
  ctaText: { fontSize: mapSizes.type.field, color: colors.textInverse },
  noFlyer: { fontSize: mapSizes.type.body, color: colors.textSecondary, paddingVertical: spacing.sm },
}));
