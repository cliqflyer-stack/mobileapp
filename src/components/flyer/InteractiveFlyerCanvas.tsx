import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, Text, TouchableOpacity, View } from 'react-native';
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
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../ui/Icon';
import { CachedImage } from '../ui/CachedImage';
import { Hotspot } from '../../data/flyerData';
import { createThemedStyles, useTheme, iconSizes } from '../../theme';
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
  /** Product name for screen readers. */
  getHotspotLabel?: (hotspot: Hotspot) => string | undefined;
  /** Product to zoom in on when the flyer opens, as when arriving from a search result. */
  focusHotspotId?: string;
  /** Product whose details are open; it is kept above the details sheet. */
  activeHotspotId?: string | null;
  /** Height at the bottom covered by the tab bar or the details sheet. */
  bottomInset: number;
}

/** Lets the screen transition finish before zooming, so the shopper sees where it goes. */
const FOCUS_DELAY_MS = 300;
const FOCUS_TIMING = { duration: 450, easing: Easing.out(Easing.cubic) };

/**
 * The flyer as a photo-style viewer: drag to move around it, pinch to zoom, tap a product to
 * circle it. On the web a mouse wheel moves it too, and a trackpad pinch zooms.
 */
export const InteractiveFlyerCanvas: React.FC<InteractiveFlyerCanvasProps> = ({
  flyerImage,
  aspectRatio,
  hotspots,
  selectedHotspotIds,
  onToggleHotspot,
  getHotspotLabel,
  focusHotspotId,
  activeHotspotId,
  bottomInset,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pinched = useSharedValue(false);
  const viewportRef = useRef<React.ComponentRef<typeof View>>(null);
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
    },
    onActivate: () => {
      'worklet';
      scheduleOnRN(startDrag);
    },
    onUpdate: (event) => {
      'worklet';
      x.set(clampX(x.get() + event.changeX, scale.get(), view));
      y.set(clampY(y.get() + event.changeY, scale.get(), view));
    },
    onDeactivate: (event) => {
      'worklet';
      scheduleOnRN(endDrag);
      // Glide on like a scroll view, but not after a pinch, where the last finger would fling it.
      if (pinched.get()) return;
      x.set(withDecay({ velocity: event.velocityX, clamp: [minX(scale.get(), view), 0] }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [minY(scale.get(), view), 0] }));
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  // Zoom to the searched product once. Afterwards only keep the flyer within its limits, and
  // the product with open details above the sheet.
  useEffect(() => {
    if (size.width === 0 || size.height === 0) return;
    const limits: Viewport = {
      width: size.width,
      height: size.height,
      contentHeight: size.width * aspectRatio,
      bottomInset,
    };

    const target = hotspots.find((h) => h.id === focusHotspotId);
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
  }, [size, aspectRatio, bottomInset, hotspots, focusHotspotId, activeHotspotId, scale, x, y]);

  // Mouse and trackpad in a desktop browser.
  useEffect(() => {
    if (Platform.OS !== 'web' || size.width === 0) return;
    const node = viewportRef.current as unknown as HTMLElement | null;
    if (!node) return;
    const limits: Viewport = {
      width: size.width,
      height: size.height,
      contentHeight: size.width * aspectRatio,
      bottomInset,
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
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
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener('wheel', onWheel);
  }, [size, aspectRatio, bottomInset, scale, x, y]);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  const toggle = (hotspotId: string) => {
    if (!dragged.current) onToggleHotspot(hotspotId);
  };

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
      <View style={styles.outerContainer}>
        <GestureDetector gesture={gesture}>
          <View
            ref={viewportRef}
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
                {/* The Flyer Image, decoded at full size so it stays sharp when zoomed */}
                <CachedImage
                  source={flyerImage}
                  style={styles.flyerImage}
                  contentFit="cover"
                  allowDownscaling={false}
                />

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
                {hotspots.map((hotspot) => {
                  const isSelected = selectedHotspotIds.includes(hotspot.id);
                  const name = getHotspotLabel?.(hotspot) ?? 'product';
                  return (
                    <TouchableOpacity
                      key={hotspot.id}
                      activeOpacity={0.85}
                      onPress={() => toggle(hotspot.id)}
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
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={
                        isSelected ? `Remove circle from ${name}` : `Circle ${name}`
                      }
                    >
                      {/* Subtle pulsing indicator to show products are interactive */}
                      <View style={styles.hotspotCenterDot} />
                    </TouchableOpacity>
                  );
                })}

                {/* A hand-drawn marker ring on each selected product */}
                {rings.map(({ id, bounds }) => (
                  <SketchedCircle
                    key={`sketch-${id}`}
                    width={bounds.width}
                    height={bounds.height}
                    style={{ left: bounds.left, top: bounds.top }}
                  />
                ))}
              </Animated.View>
            )}
          </View>
        </GestureDetector>

        {/* Hint pill banner at top of flyer */}
        <View style={styles.hintBadge} pointerEvents="none">
          <Icon name="crosshair" size={iconSizes.inline} color={colors.primaryDark} />
          <Text style={styles.hintText}>Pinch to zoom · tap to circle</Text>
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
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.surfaceWhite,
    position: 'relative',
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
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
