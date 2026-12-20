import React, { createContext, useContext } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, ScrollViewProps, StyleSheet, View } from 'react-native';
import { GestureDetector, useNativeGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, SharedValue, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { aiTransitionMotion } from '../../theme';

export interface AiSwipeDownAreaProps {
  /** The screen's transition value: 1 = results, 0 = home. The drag writes to it. */
  progress: SharedValue<number>;
  /** How far the sheet travels between those two, in points. */
  travel: { readonly value: number };
  /** Height of the header row. A drag that starts there works however far the list is scrolled. */
  headerHeight: number;
  /** False with reduce motion: nothing follows the finger, a long enough swipe still goes back. */
  follow: boolean;
  /**
   * Called when the drag was far or fast enough to go back. `moving` is true when the sheet is
   * already on its way down, so the screen must not start that animation itself.
   */
  onClose: (moving: boolean) => void;
  /** Called once a sheet that was already moving has stopped. */
  onClosed: () => void;
  children: React.ReactNode;
}

const ScrollContext = createContext<{
  scrollY: SharedValue<number>;
  scrollGesture: ReturnType<typeof useNativeGesture>;
  /** True while the sheet follows the finger. */
  dragging: SharedValue<boolean>;
} | null>(null);

const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);

const { duration, swipeSlop, swipeCloseShare, swipeCloseVelocity, swipeSettle, easing } = aiTransitionMotion;

/**
 * Lets the results be pulled down to reveal the home view, like a native sheet. It only starts from
 * the header or with the list at its top, so it never competes with scrolling.
 *
 * Needs a GestureHandlerRootView around it that does not move with the sheet: Android measures the
 * drag from that view, so a moving one makes the sheet jump back and forth under the finger.
 */
export const AiSwipeDownArea: React.FC<AiSwipeDownAreaProps> = ({
  progress,
  travel,
  headerHeight,
  follow,
  onClose,
  onClosed,
  children,
}) => {
  const scrollY = useSharedValue(0);
  const eligible = useSharedValue(false);
  const dragging = useSharedValue(false);
  const scrollGesture = useNativeGesture({});

  const pan = usePanGesture({
    // Downward only: moving up or sideways first leaves the touch to the list and its buttons.
    activeOffsetY: swipeSlop,
    failOffsetY: -swipeSlop,
    failOffsetX: [-swipeSlop * 2, swipeSlop * 2],
    simultaneousWith: scrollGesture,
    onBegin: (event) => {
      'worklet';
      eligible.value = event.y <= headerHeight || scrollY.value <= 0;
    },
    onActivate: () => {
      'worklet';
      // Not before the opening animation has fully ended: a drag would cut off its last moments.
      eligible.value = eligible.value && progress.value === 1;
      dragging.value = eligible.value && follow;
    },
    onUpdate: (event) => {
      'worklet';
      if (!eligible.value || !follow) return;
      progress.set(1 - Math.max(0, event.translationY) / travel.value);
    },
    onDeactivate: (event) => {
      'worklet';
      dragging.value = false;
      if (!eligible.value) return;
      eligible.value = false;
      const far = event.translationY > travel.value * swipeCloseShare;
      const flung = event.velocityY > swipeCloseVelocity && event.translationY > swipeSlop;
      if (!event.canceled && (far || flung)) {
        scheduleOnRN(onClose, follow);
        if (!follow) return;
        // Starts here, on the UI thread: waiting for the screen to render would hold the sheet still.
        progress.set(
          withTiming(0, { duration, easing: Easing.bezier(...easing) }, () => {
            scheduleOnRN(onClosed);
          }),
        );
      } else if (follow) {
        progress.set(withTiming(1, { duration: swipeSettle, easing: Easing.bezier(...easing) }));
      }
    },
  });

  return (
    <ScrollContext.Provider value={{ scrollY, scrollGesture, dragging }}>
      <GestureDetector gesture={pan}>
        <View style={styles.fill} collapsable={false}>
          {children}
        </View>
      </GestureDetector>
    </ScrollContext.Provider>
  );
};

/**
 * The results list inside an AiSwipeDownArea: it reports whether it is at its top, and holds still
 * while the sheet is dragged. Otherwise pushing the sheet back up would scroll the list as well.
 */
export const AiSwipeDownScrollView: React.FC<
  ScrollViewProps & { ref?: React.Ref<React.ComponentRef<typeof ScrollView>> }
> = (props) => {
  const context = useContext(ScrollContext);
  if (!context) throw new Error('AiSwipeDownScrollView must be inside AiSwipeDownArea');
  const { scrollY, scrollGesture, dragging } = context;

  const animatedProps = useAnimatedProps(() => ({ scrollEnabled: !dragging.value }));

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.set(event.nativeEvent.contentOffset.y);
    props.onScroll?.(event);
  };

  return (
    <GestureDetector gesture={scrollGesture}>
      {/* No rubber banding: at the top, a pull moves the whole sheet instead of the list. */}
      <AnimatedScrollView
        {...props}
        animatedProps={animatedProps}
        bounces={false}
        overScrollMode="never"
        scrollEventThrottle={16}
        onScroll={handleScroll}
      />
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
