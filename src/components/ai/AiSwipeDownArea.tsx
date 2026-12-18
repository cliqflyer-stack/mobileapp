import React, { createContext, useContext } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, ScrollViewProps, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useNativeGesture,
  usePanGesture,
} from 'react-native-gesture-handler';
import { Easing, SharedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { aiTransitionMotion } from '../../theme';

export interface AiSwipeDownAreaProps {
  /** The screen's transition value: 1 = results, 0 = home. The drag writes to it. */
  progress: SharedValue<number>;
  /** How far the sheet travels between those two, in points. */
  travel: SharedValue<number>;
  /** Height of the header row. A drag that starts there works however far the list is scrolled. */
  headerHeight: number;
  /** False with reduce motion: nothing follows the finger, a long enough swipe still goes back. */
  follow: boolean;
  /** Called when the drag was far or fast enough to go back. */
  onClose: () => void;
  children: React.ReactNode;
}

const ScrollContext = createContext<{
  scrollY: SharedValue<number>;
  scrollGesture: ReturnType<typeof useNativeGesture>;
} | null>(null);

const { swipeSlop, swipeCloseShare, swipeCloseVelocity, swipeSettle, easing } = aiTransitionMotion;

/**
 * Lets the results be pulled down to reveal the home view, like a native sheet. It only starts from
 * the header or with the list at its top, so it never competes with scrolling.
 */
export const AiSwipeDownArea: React.FC<AiSwipeDownAreaProps> = ({
  progress,
  travel,
  headerHeight,
  follow,
  onClose,
  children,
}) => {
  const scrollY = useSharedValue(0);
  const eligible = useSharedValue(false);
  const scrollGesture = useNativeGesture({});

  const pan = usePanGesture({
    // Downward only: moving up or sideways first leaves the touch to the list and its buttons.
    activeOffsetY: swipeSlop,
    failOffsetY: -swipeSlop,
    failOffsetX: [-swipeSlop * 2, swipeSlop * 2],
    simultaneousWith: scrollGesture,
    onBegin: (event) => {
      'worklet';
      // Not while the opening or closing animation is still running.
      eligible.value = progress.value > 0.999 && (event.y <= headerHeight || scrollY.value <= 0);
    },
    onUpdate: (event) => {
      'worklet';
      if (!eligible.value || !follow) return;
      progress.set(1 - Math.max(0, event.translationY) / travel.value);
    },
    onDeactivate: (event) => {
      'worklet';
      if (!eligible.value) return;
      eligible.value = false;
      const far = event.translationY > travel.value * swipeCloseShare;
      const flung = event.velocityY > swipeCloseVelocity && event.translationY > swipeSlop;
      if (!event.canceled && (far || flung)) {
        scheduleOnRN(onClose);
      } else if (follow) {
        progress.set(withTiming(1, { duration: swipeSettle, easing: Easing.bezier(...easing) }));
      }
    },
  });

  return (
    <GestureHandlerRootView style={styles.fill}>
      <ScrollContext.Provider value={{ scrollY, scrollGesture }}>
        <GestureDetector gesture={pan}>
          <View style={styles.fill} collapsable={false}>
            {children}
          </View>
        </GestureDetector>
      </ScrollContext.Provider>
    </GestureHandlerRootView>
  );
};

/** The results list inside an AiSwipeDownArea: it reports whether it is at its top. */
export const AiSwipeDownScrollView: React.FC<
  ScrollViewProps & { ref?: React.Ref<React.ComponentRef<typeof ScrollView>> }
> = (props) => {
  const context = useContext(ScrollContext);
  if (!context) throw new Error('AiSwipeDownScrollView must be inside AiSwipeDownArea');
  const { scrollY, scrollGesture } = context;

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.set(event.nativeEvent.contentOffset.y);
    props.onScroll?.(event);
  };

  return (
    <GestureDetector gesture={scrollGesture}>
      {/* No rubber banding: at the top, a pull moves the whole sheet instead of the list. */}
      <ScrollView
        {...props}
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
