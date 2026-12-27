import React, { createContext, memo, useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../ui/Icon';
import { CachedImage } from '../ui/CachedImage';
import type { Hotspot, Product } from '../../data/flyerData';
import { createThemedStyles, flyerSwipeMotion, useTheme, iconSizes } from '../../theme';
import type { FlyerSwipe } from './FlyerPager';
import { SketchedCircle } from './SketchedCircle';
import { clampX, clampY, focusOn, minX, minY, Viewport, zoomAt } from './zoom';

interface InteractiveFlyerCanvasProps {
  flyerImage: any;
  aspectRatio: number;
  hotspots: Hotspot[];
  /** Hotspots with a circle around them. */
  selectedHotspotIds: readonly string[];
  /** A tap on a product or its ring. */
  onToggleHotspot: (hotspotId: string) => void;
  /** The flyer's products by ID, whose names screen readers say. Undefined until they have loaded. */
  products?: Readonly<Record<string, Product>>;
  /** Product to zoom in on when the flyer opens, as when arriving from a search result. */
  focusHotspotId?: string;
  /** Product whose details are open; it is kept above the details sheet. */
  activeHotspotId?: string | null;
  /** Space kept below the flyer's end, such as what the details sheet covers. */
  bottomInset: number;
  /** False for a flyer waiting beside the current one. */
  active?: boolean;
  /** Its place among the flyers to swipe between. Undefined when it is the only one. */
  swipe?: FlyerSwipe;
  /** Shown under the flyer's end at its own size, which zooming leaves as it is. */
  footer?: React.ReactNode;
}

/**
 * For the buttons of the footer: runs the action, unless the press was the end of a drag that
 * scrolled the page.
 */
export const FooterTapContext = createContext<(action: () => void) => void>((action) => action());

/** What a one-finger drag does, decided once it has a direction. */
const DRAG_UNDECIDED = 0;
const DRAG_MOVES_FLYER = 1;
const DRAG_TURNS_PAGE = 2;
/** Zoomed in further than this, a sideways drag moves around the flyer instead of leaving it. */
const FIT_SCALE = 1.01;
/** A trackpad swipe turns one page: this far sideways, then not again until it has been still. */
const WHEEL_TURN = 40;
const WHEEL_REST_MS = 160;

/** Lets the screen transition finish before zooming, so the shopper sees where it goes. */
const FOCUS_DELAY_MS = 300;
const FOCUS_TIMING = { duration: 450, easing: Easing.out(Easing.cubic) };

interface HotspotTargetProps {
  hotspot: Hotspot;
  name: string;
  selected: boolean;
  onPress: (hotspotId: string) => void;
}

/** The touch area of one product. A flyer can have many, so only those that change are drawn again. */
const HotspotTarget = memo(function HotspotTarget({ hotspot, name, selected, onPress }: HotspotTargetProps) {
  const styles = useStyles();
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(hotspot.id)}
      style={[
        styles.hotspotTouchArea,
        {
          left: `${hotspot.x * 100}%`,
          top: `${hotspot.y * 100}%`,
          width: `${hotspot.width * 100}%`,
          height: `${hotspot.height * 100}%`,
        },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={selected ? `Remove circle from ${name}` : `Circle ${name}`}
    >
      {/* Subtle indicator to show products are interactive */}
      <View style={styles.hotspotCenterDot} />
    </TouchableOpacity>
  );
});

interface RingProps {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A hand-drawn marker ring on a selected product. */
const Ring = memo(function Ring({ left, top, width, height }: RingProps) {
  return <SketchedCircle width={width} height={height} style={{ left, top }} />;
});

/**
 * The flyer as a photo-style viewer: drag to move around it, pinch to zoom, tap a product to
 * circle it. While it fits the screen, a sideways swipe goes to the next or previous flyer. On the
 * web a mouse wheel moves it too, and a trackpad pinch zooms.
 */
export const InteractiveFlyerCanvas: React.FC<InteractiveFlyerCanvasProps> = ({
  flyerImage,
  aspectRatio,
  hotspots,
  selectedHotspotIds,
  onToggleHotspot,
  products,
  focusHotspotId,
  activeHotspotId,
  bottomInset,
  active = true,
  swipe,
  footer,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pinched = useSharedValue(false);
  const drag = useSharedValue(DRAG_UNDECIDED);
  const movedX = useSharedValue(0);
  const movedY = useSharedValue(0);
  // For the wheel listener, which outlives a render.
  const stepRef = useRef(swipe?.step);
  useEffect(() => {
    stepRef.current = swipe?.step;
  });
  const frameRef = useRef<React.ComponentRef<typeof View>>(null);
  const footerRef = useRef<React.ComponentRef<typeof View>>(null);
  const [footerHeight, setFooterHeight] = useState(0);
  const tailHeight = footer ? footerHeight : 0;
  const focused = useRef<string | null>(null);
  // A drag that ends on a product must not also circle it.
  const dragged = useRef(false);

  const canvasWidth = size.width;
  const canvasHeight = canvasWidth * aspectRatio;
  const view: Viewport = {
    width: canvasWidth,
    height: size.height,
    contentHeight: canvasHeight,
    bottomInset,
    tailHeight,
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  const startDrag = useCallback(() => {
    dragged.current = true;
  }, []);
  // After the click that the browser sends when the mouse or finger lifts.
  const endDrag = useCallback(() => {
    setTimeout(() => {
      dragged.current = false;
    }, 50);
  }, []);

  const pinch = usePinchGesture({
    onActivate: () => {
      'worklet';
      pinched.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const next = zoomAt(
        { scale: scale.get(), x: x.get(), y: y.get() },
        event.scaleChange,
        event.focalX,
        event.focalY,
        view,
      );
      scale.set(next.scale);
      x.set(next.x);
      y.set(next.y);
    },
  });

  const pan = usePanGesture({
    minDistance: 6,
    averageTouches: true,
    onBegin: () => {
      'worklet';
      // A touch stops a flyer that is still gliding.
      cancelAnimation(x);
      cancelAnimation(y);
      pinched.set(false);
      drag.set(DRAG_UNDECIDED);
      movedX.set(0);
      movedY.set(0);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(startDrag);
    },
    onUpdate: (event) => {
      'worklet';
      let moveX = event.changeX;
      let moveY = event.changeY;
      if (drag.get() === DRAG_UNDECIDED) {
        moveX += movedX.get();
        moveY += movedY.get();
        movedX.set(moveX);
        movedY.set(moveY);
        if (swipe && scale.get() <= FIT_SCALE && !pinched.get()) {
          if (Math.max(Math.abs(moveX), Math.abs(moveY)) < flyerSwipeMotion.axisSlop) return;
          drag.set(Math.abs(moveX) > Math.abs(moveY) ? DRAG_TURNS_PAGE : DRAG_MOVES_FLYER);
        } else {
          drag.set(DRAG_MOVES_FLYER);
        }
      }
      if (swipe && drag.get() === DRAG_TURNS_PAGE) {
        const at = swipe.position.get();
        const past = (at <= swipe.first && moveX > 0) || (at >= swipe.last && moveX < 0);
        swipe.position.set(at - (moveX * (past ? flyerSwipeMotion.edgeResistance : 1)) / swipe.distance);
        return;
      }
      x.set(clampX(x.get() + moveX, scale.get(), view));
      y.set(clampY(y.get() + moveY, scale.get(), view));
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(endDrag);
      if (swipe && drag.get() === DRAG_TURNS_PAGE) {
        const from = swipe.target.get();
        const travelled = swipe.position.get() - from;
        const flung = Math.abs(event.velocityX) > flyerSwipeMotion.turnVelocity;
        // A flick back towards the flyer keeps it, however far it was dragged.
        const turns = flung ? event.velocityX * travelled < 0 : Math.abs(travelled) > flyerSwipeMotion.turnShare;
        const wanted = turns ? from + Math.sign(travelled) : from;
        const place = Math.min(swipe.last, Math.max(swipe.first, wanted));
        swipe.target.set(place);
        swipe.position.set(
          withSpring(place, { ...flyerSwipeMotion.spring, velocity: -event.velocityX / swipe.distance }),
        );
        scheduleOnRN(swipe.onTurn, place);
        return;
      }
      // Glide on like a scroll view, but not after a pinch, where the last finger would fling it.
      if (pinched.get()) return;
      x.set(withDecay({ velocity: event.velocityX, clamp: [minX(scale.get(), view), 0] }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [minY(scale.get(), view), 0] }));
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  // Up and down over the footer scrolls the page; sideways is left to the row inside it.
  const footerPan = usePanGesture({
    activeOffsetY: [-6, 6],
    failOffsetX: [-6, 6],
    onBegin: () => {
      'worklet';
      cancelAnimation(y);
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(startDrag);
    },
    onUpdate: (event) => {
      'worklet';
      y.set(clampY(y.get() + event.changeY, scale.get(), view));
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(endDrag);
      y.set(withDecay({ velocity: event.velocityY, clamp: [minY(scale.get(), view), 0] }));
    },
  });

  // Zoom to the searched product once. Afterwards only keep the flyer within its limits, and
  // the product with open details above the sheet.
  useEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const limits: Viewport = {
      width: size.width,
      height: size.height,
      contentHeight: size.width * aspectRatio,
      bottomInset,
      tailHeight,
    };

    const target = hotspots.find((h) => h.id === focusHotspotId);
    // Once let go of, the same product can be zoomed to again.
    if (!target) focused.current = null;
    if (target && focused.current !== target.id) {
      focused.current = target.id;
      const next = focusOn(target, limits);
      scale.set(withDelay(FOCUS_DELAY_MS, withTiming(next.scale, FOCUS_TIMING)));
      x.set(withDelay(FOCUS_DELAY_MS, withTiming(next.x, FOCUS_TIMING)));
      y.set(withDelay(FOCUS_DELAY_MS, withTiming(next.y, FOCUS_TIMING)));
      return;
    }
    // While the searched product's details are open, leave it where the zoom put it.
    if (target && target.id === activeHotspotId) return;

    const active = hotspots.find((h) => h.id === activeHotspotId);
    let nextY = y.get();
    if (active) {
      const top = nextY + scale.get() * active.y * limits.contentHeight;
      const bottom = top + scale.get() * active.height * limits.contentHeight;
      const visible = limits.height - bottomInset;
      if (bottom > visible) nextY -= Math.min(top, bottom - visible + 16);
    }
    nextY = clampY(nextY, scale.get(), limits);
    if (nextY !== y.get()) y.set(withTiming(nextY));
  }, [size, aspectRatio, bottomInset, tailHeight, hotspots, focusHotspotId, activeHotspotId, scale, x, y]);

  // Mouse and trackpad in a desktop browser.
  useEffect(() => {
    if (Platform.OS !== 'web' || size.width === 0) return;
    const node = frameRef.current as unknown as HTMLElement | null;
    if (!node) return;
    const limits: Viewport = {
      width: size.width,
      height: size.height,
      contentHeight: size.width * aspectRatio,
      bottomInset,
      tailHeight,
    };
    let sideways = 0;
    let turned = false;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      // Sideways over the footer moves its row: not the flyer, nor on to the next one.
      const below = footerRef.current as unknown as HTMLElement | null;
      if (
        !event.ctrlKey &&
        Math.abs(event.deltaX) > Math.abs(event.deltaY) &&
        below?.contains(event.target as Node)
      ) {
        return;
      }
      event.preventDefault();
      if (
        stepRef.current &&
        !event.ctrlKey &&
        scale.get() <= FIT_SCALE &&
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        clearTimeout(rest);
        rest = setTimeout(() => {
          sideways = 0;
          turned = false;
        }, WHEEL_REST_MS);
        sideways += event.deltaX;
        if (!turned && Math.abs(sideways) > WHEEL_TURN) {
          turned = true;
          stepRef.current(sideways > 0 ? 1 : -1);
        }
        return;
      }
      // A trackpad pinch arrives as a wheel event with Ctrl held.
      if (event.ctrlKey) {
        const box = node.getBoundingClientRect();
        const next = zoomAt(
          { scale: scale.get(), x: x.get(), y: y.get() },
          Math.exp(-event.deltaY * 0.01),
          event.clientX - box.left,
          event.clientY - box.top,
          limits,
        );
        scale.set(next.scale);
        x.set(next.x);
        y.set(next.y);
      } else {
        x.set(clampX(x.get() - event.deltaX, scale.get(), limits));
        y.set(clampY(y.get() - event.deltaY, scale.get(), limits));
      }
    };
    // A mouse drag that starts on a picture in the footer must scroll, not pick the picture up.
    const keepDragging = (event: Event) => event.preventDefault();
    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('dragstart', keepDragging);
    return () => {
      clearTimeout(rest);
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('dragstart', keepDragging);
    };
  }, [size, aspectRatio, bottomInset, tailHeight, scale, x, y]);

  // The full-size picture takes tens of megabytes, so it is only loaded for a flyer being zoomed.
  const [zoomed, setZoomed] = useState(false);
  useAnimatedReaction(
    () => scale.get() > FIT_SCALE,
    (now, before) => {
      if (now && !before) scheduleOnRN(setZoomed, true);
    },
  );

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  const footerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value + canvasHeight * scale.value }],
  }));

  // Stays the same function, so that a change to the list does not redraw every product.
  const latest = useRef({ active, onToggleHotspot });
  useEffect(() => {
    latest.current = { active, onToggleHotspot };
  });
  const toggle = useCallback((hotspotId: string) => {
    if (!dragged.current && latest.current.active) latest.current.onToggleHotspot(hotspotId);
  }, []);
  const tap = useCallback((action: () => void) => {
    if (!dragged.current) action();
  }, []);

  // Size the ring around the product without distorting it, and keep it inside the flyer
  const getRingBounds = (hotspot: Hotspot) => {
    const baseW = hotspot.width * canvasWidth;
    const baseH = hotspot.height * canvasHeight;

    const width = Math.round(Math.min(Math.max(56, baseW * 1.3), canvasWidth));
    const height = Math.round(Math.min(Math.max(56, baseH * 1.3), canvasHeight));

    const centerX = (hotspot.x + hotspot.width / 2) * canvasWidth;
    const centerY = (hotspot.y + hotspot.height / 2) * canvasHeight;
    const left = Math.round(Math.max(0, Math.min(canvasWidth - width, centerX - width / 2)));
    const top = Math.round(Math.max(0, Math.min(canvasHeight - height, centerY - height / 2)));

    return { left, top, width, height };
  };

  const rings = hotspots
    .filter((h) => selectedHotspotIds.includes(h.id))
    .map((h) => ({ id: h.id, bounds: getRingBounds(h) }));

  return (
    <GestureHandlerRootView style={styles.fill}>
      <View ref={frameRef} style={styles.outerContainer}>
        <GestureDetector gesture={gesture}>
          <View
            style={styles.viewport}
            onLayout={handleLayout}
            collapsable={false}
          >
            {canvasWidth > 0 && (
              <Animated.View
                style={[
                  styles.content,
                  { width: canvasWidth, height: canvasHeight },
                  contentStyle,
                ]}
              >
                {/* The flyer at screen size, the one in view before its neighbours */}
                <CachedImage
                  source={flyerImage}
                  style={styles.flyerImage}
                  contentFit="cover"
                  priority={active ? 'high' : 'low'}
                />
                {/* Over it at full size, so it is sharp when zoomed. Browsers always use full size. */}
                {zoomed && active && Platform.OS !== 'web' ? (
                  <CachedImage
                    source={flyerImage}
                    style={styles.sharpImage}
                    contentFit="cover"
                    allowDownscaling={false}
                    accessible={false}
                  />
                ) : null}

                {/* A ring's margin removes it too. It sits under the hotspots, so a neighbouring
                    product still wins where the two overlap. */}
                {rings.map(({ id, bounds }) => (
                  <TouchableOpacity
                    key={`ring-target-${id}`}
                    activeOpacity={1}
                    accessible={false}
                    onPress={() => toggle(id)}
                    style={[styles.ringTouchArea, bounds]}
                  />
                ))}

                {/* Tap Targets / Hotspots */}
                {hotspots.map((hotspot) => (
                  <HotspotTarget
                    key={hotspot.id}
                    hotspot={hotspot}
                    name={products?.[hotspot.productId]?.name ?? 'product'}
                    selected={selectedHotspotIds.includes(hotspot.id)}
                    onPress={toggle}
                  />
                ))}

                {rings.map(({ id, bounds }) => (
                  <Ring key={`sketch-${id}`} {...bounds} />
                ))}
              </Animated.View>
            )}
          </View>
        </GestureDetector>

        {footer && canvasWidth > 0 ? (
          <GestureDetector gesture={footerPan} touchAction="pan-x">
            <Animated.View
              ref={footerRef}
              style={[styles.footer, footerStyle]}
              onLayout={(e) => setFooterHeight(e.nativeEvent.layout.height)}
              collapsable={false}
            >
              <FooterTapContext.Provider value={tap}>{footer}</FooterTapContext.Provider>
            </Animated.View>
          </GestureDetector>
        ) : null}

        {/* Hint pill banner at top of flyer */}
        <View style={styles.hintBadge} pointerEvents="none">
          <Icon name="crosshair" size={iconSizes.inline} color={colors.primaryDark} />
          <Text style={styles.hintText}>
            {swipe ? 'Swipe for next · pinch to zoom · tap to circle' : 'Pinch to zoom · tap to circle'}
          </Text>
        </View>
      </View>
    </GestureHandlerRootView>
  );
};

const useStyles = createThemedStyles((colors) => ({
  fill: {
    flex: 1,
  },
  outerContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  footer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
  },
  viewport: {
    flex: 1,
    overflow: 'hidden',
  },
  content: {
    position: 'absolute',
    top: 0,
    left: 0,
    transformOrigin: 'top left',
  },
  flyerImage: {
    width: '100%',
    height: '100%',
  },
  sharpImage: {
    ...StyleSheet.absoluteFill,
  },
  ringTouchArea: {
    position: 'absolute',
    zIndex: 5,
  },
  hotspotTouchArea: {
    position: 'absolute',
    borderRadius: 8,
    // Soft transparent touch hit area
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    alignItems: 'flex-end',
    justifyContent: 'flex-start',
    padding: 2,
    zIndex: 10,
  },
  hotspotCenterDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(220, 38, 38, 0.35)',
    margin: 4,
  },
  hintBadge: {
    position: 'absolute',
    top: 10,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.background,
    opacity: 0.96,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: colors.borderLight,
    zIndex: 30,
  },
  hintText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primaryDark,
  },
}));
