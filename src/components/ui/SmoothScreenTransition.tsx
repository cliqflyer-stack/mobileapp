import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { createThemedStyles } from '../../theme';
import { ScreenFocusContext } from './TabBarHost';

export type TransitionDirection = 'forward' | 'back' | 'tab' | 'none';

interface SmoothScreenTransitionProps {
  screenKey: string;
  direction?: TransitionDirection;
  children: React.ReactNode;
}

interface OutgoingLayer {
  key: string;
  node: React.ReactNode;
  direction: TransitionDirection;
}

// Mode encoded as a number so the UI-thread styles can branch without JS.
const MODE_PUSH = 0;
const MODE_POP = 1;
const MODE_TAB = 2;
const MODE_FADE = 3; // reduce-motion / no direction

const PARALLAX = 0.28; // underlying screen moves 28% of the width, like iOS
const DIM_MAX = 0.12;

const PUSH_SPRING = { damping: 24, stiffness: 240, mass: 1, overshootClamping: true } as const;
const TAB_TIMING = { duration: 200, easing: Easing.bezier(0.2, 0.9, 0.3, 1) } as const;
const FADE_TIMING = { duration: 120, easing: Easing.out(Easing.quad) } as const;

function modeFor(direction: TransitionDirection, reduceMotion: boolean): number {
  if (reduceMotion || direction === 'none') return MODE_FADE;
  if (direction === 'forward') return MODE_PUSH;
  if (direction === 'back') return MODE_POP;
  return MODE_TAB;
}

export const SmoothScreenTransition: React.FC<SmoothScreenTransitionProps> = ({
  screenKey,
  direction = 'forward',
  children,
}) => {
  const styles = useStyles();
  // The current layer always renders live `children`; only the outgoing layer is frozen.
  const [outgoing, setOutgoing] = useState<OutgoingLayer | null>(null);

  // UI committed on the previous render of the current screen (becomes the outgoing layer).
  const lastNode = useRef<React.ReactNode>(children);
  const lastKey = useRef(screenKey);

  useEffect(() => {
    lastNode.current = children;
  });

  const progress = useSharedValue(1);
  const mode = useSharedValue(MODE_PUSH);
  const width = useSharedValue(0);
  const reduceMotion = useRef(false);
  const mounted = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      if (active) reduceMotion.current = v;
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (v) => {
      reduceMotion.current = v;
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const finish = (gen: number) => {
    // Ignore completions from animations that a newer navigation has superseded.
    if (gen === generation.current) setOutgoing(null);
  };

  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    // Layout effects run before paint, so freezing the old screen here causes no visible flash.
    setOutgoing({ key: lastKey.current, node: lastNode.current, direction });
    lastKey.current = screenKey;
    const gen = ++generation.current;
    const m = modeFor(direction, reduceMotion.current);
    mode.value = m;
    progress.value = 0;
    const onDone = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finish, gen);
    };
    if (m === MODE_PUSH || m === MODE_POP) {
      progress.value = withSpring(1, PUSH_SPRING, onDone);
    } else {
      progress.value = withTiming(1, m === MODE_TAB ? TAB_TIMING : FADE_TIMING, onDone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per navigation
  }, [screenKey]);

  const incomingStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const w = width.value;
    switch (mode.value) {
      case MODE_PUSH:
        return { opacity: 1, transform: [{ translateX: (1 - p) * w }, { scale: 1 }] };
      case MODE_POP:
        return { opacity: 1, transform: [{ translateX: -(1 - p) * w * PARALLAX }, { scale: 1 }] };
      case MODE_TAB:
        return { opacity: p, transform: [{ translateX: 0 }, { scale: 0.98 + 0.02 * p }] };
      default:
        return { opacity: p, transform: [{ translateX: 0 }, { scale: 1 }] };
    }
  });

  const outgoingStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const w = width.value;
    switch (mode.value) {
      case MODE_PUSH:
        return { opacity: 1, transform: [{ translateX: -p * w * PARALLAX }, { scale: 1 }] };
      case MODE_POP:
        return { opacity: 1, transform: [{ translateX: p * w }, { scale: 1 }] };
      case MODE_TAB:
        return { opacity: 1 - p, transform: [{ translateX: 0 }, { scale: 1 - 0.02 * p }] };
      default:
        return { opacity: 1 - p, transform: [{ translateX: 0 }, { scale: 1 }] };
    }
  });

  // Dim whichever screen is underneath during push/pop.
  const dimStyle = useAnimatedStyle(() => {
    const p = progress.value;
    if (mode.value === MODE_PUSH) return { opacity: DIM_MAX * p };
    if (mode.value === MODE_POP) return { opacity: DIM_MAX * (1 - p) };
    return { opacity: 0 };
  });

  const outgoingOnTop = outgoing?.direction === 'back';

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        width.value = e.nativeEvent.layout.width;
      }}
    >
      {outgoing && (
        <Animated.View
          pointerEvents="none"
          renderToHardwareTextureAndroid
          shouldRasterizeIOS
          style={[styles.layer, { zIndex: outgoingOnTop ? 2 : 1 }, outgoingStyle]}
        >
          <ScreenFocusContext.Provider value={false}>{outgoing.node}</ScreenFocusContext.Provider>
          {!outgoingOnTop && <Animated.View pointerEvents="none" style={[styles.dim, dimStyle]} />}
        </Animated.View>
      )}

      <Animated.View
        renderToHardwareTextureAndroid={Boolean(outgoing)}
        shouldRasterizeIOS={Boolean(outgoing)}
        style={[styles.layer, { zIndex: outgoingOnTop ? 1 : 2 }, incomingStyle]}
      >
        {children}
        {outgoingOnTop && <Animated.View pointerEvents="none" style={[styles.dim, dimStyle]} />}
      </Animated.View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.background,
    width: '100%',
    height: '100%',
  },
  layer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
  },
  dim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.primaryDark,
  },
}));
