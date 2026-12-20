import React, { useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, SharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { aiTransitionMotion } from '../../theme';

const { swipeSlop, swipeCloseShare, swipeCloseVelocity, swipeSettle, easing } = aiTransitionMotion;

interface AiDockedResultsProps {
  /** The search and what came of it, for screen readers. */
  label: string;
  /** How much of the results shows on the home view, and how much once they were pulled lower. */
  height: number;
  peek: number;
  /** False once they were pulled lower, which uncovers the suggestion chips. */
  raised: boolean;
  /** 1 = raised, 0 = lowered. Dragging writes to it. */
  raise: SharedValue<number>;
  /** The screen's transition value: 1 = results, 0 = home. Pulling up writes to it. */
  progress: SharedValue<number>;
  /** How far the results travel between those two, in points. */
  travel: { readonly value: number };
  /** False with reduce motion: nothing follows the finger, a long enough swipe still works. */
  follow: boolean;
  onRaisedChange: (raised: boolean) => void;
  onOpen: () => void;
}

/** On web, letting go of a drag also clicks what is under the pointer. Such a click comes at once. */
const CLICK_AFTER_DRAG_MS = 100;

const clamp = (value: number) => {
  'worklet';
  return Math.min(1, Math.max(0, value));
};
const settleTo = (value: 0 | 1) => {
  'worklet';
  return withTiming(value, { duration: swipeSettle, easing: Easing.bezier(...easing) });
};

/**
 * Lies invisibly over the part of the results that still shows after they were swiped down. A tap or
 * a swipe up opens them again, a swipe down lowers them to uncover the suggestion chips.
 * Like AiSwipeDownArea it needs a GestureHandlerRootView around it that does not move.
 */
export const AiDockedResults: React.FC<AiDockedResultsProps> = ({
  label,
  height,
  peek,
  raised,
  raise,
  progress,
  travel,
  follow,
  onRaisedChange,
  onOpen,
}) => {
  const draggedAt = useRef(0);
  const markDragged = () => {
    draggedAt.current = Date.now();
  };
  const handlePress = () => {
    if (Date.now() - draggedAt.current > CLICK_AFTER_DRAG_MS) onOpen();
  };

  const pan = usePanGesture({
    // Only once the finger moves up or down, so a tap still opens the results.
    activeOffsetY: [-swipeSlop, swipeSlop],
    failOffsetX: [-swipeSlop * 2, swipeSlop * 2],
    onUpdate: ({ translationY }) => {
      'worklet';
      if (!follow) return;
      raise.set(clamp((raised ? 1 : 0) - translationY / (height - peek)));
      if (raised) progress.set(clamp(-translationY / travel.value));
    },
    onDeactivate: ({ translationY, velocityY, canceled }) => {
      'worklet';
      scheduleOnRN(markDragged);
      const opens = raised && translationY < 0;
      const distance = opens ? travel.value : height - peek;
      const flung = Math.abs(velocityY) > swipeCloseVelocity && velocityY * translationY > 0;
      const far = Math.abs(translationY) > distance * swipeCloseShare;
      // Pulling lowered results further down changes nothing.
      const moves = !canceled && (far || flung) && (raised || translationY < 0);
      if (moves && opens) {
        scheduleOnRN(onOpen);
        return;
      }
      if (moves) scheduleOnRN(onRaisedChange, !raised);
      if (!follow) return;
      progress.set(settleTo(0));
      if (!moves) raise.set(settleTo(raised ? 1 : 0));
    },
  });

  // Only as tall as what shows: a part below the screen would hide the button from screen readers.
  const areaStyle = useAnimatedStyle(() => ({ height: peek + raise.value * (height - peek) }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.area, areaStyle]}>
        <Pressable
          style={styles.fill}
          onPress={handlePress}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint="Opens the results again"
        />
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  area: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  fill: { flex: 1 },
});
