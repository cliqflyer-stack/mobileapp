import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from './Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { KeyboardSafeView } from './KeyboardSafeView';
import { bottomSheetMotion, createThemedStyles, radii, spacing, useTheme } from '../../theme';

interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Stays in place under the scrolling content. */
  footer?: React.ReactNode;
  /** Keeps the sheet open, whatever is tapped, while something must not be interrupted. */
  locked?: boolean;
}

const { openSpring, closeDuration, scrimFade, swipeSlop, closeShare, closeVelocity } = bottomSheetMotion;
const CLOSE = { duration: closeDuration, easing: Easing.in(Easing.cubic) };

interface SheetProps extends BottomSheetProps {
  /** Down again after `visible` went false. */
  onHidden: () => void;
  /** Counts presses of Android's Back button. */
  backPresses: number;
}

/** With reduce motion on, Reanimated skips these animations: the sheet is simply there, or gone. */
const Sheet: React.FC<SheetProps> = ({
  visible,
  title,
  onClose,
  children,
  footer,
  locked = false,
  onHidden,
  backPresses,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const insets = useSafeAreaInsets();
  /** Points below its resting place. Off the screen until the first layout gives the height. */
  const offset = useSharedValue(useWindowDimensions().height);
  const height = useSharedValue(0);
  const scrim = useSharedValue(0);

  const slideOut = useCallback(
    (then: () => void) => {
      scrim.set(withTiming(0, CLOSE));
      offset.set(
        withTiming(height.get(), CLOSE, (finished) => {
          'worklet';
          if (finished) scheduleOnRN(then);
        }),
      );
    },
    [offset, height, scrim],
  );

  // Slides out before telling the page, which may take the sheet away at once.
  const close = useCallback(() => {
    if (!locked) slideOut(onClose);
  }, [locked, slideOut, onClose]);

  // Closed by the page, for example after a choice; or opened again while it was leaving.
  useEffect(() => {
    if (height.get() === 0) return;
    if (visible) {
      scrim.set(withTiming(1, { duration: scrimFade }));
      offset.set(withSpring(0, openSpring));
    } else if (offset.get() >= height.get()) {
      onHidden(); // Already down, after a swipe or the close button.
    } else {
      slideOut(onHidden);
    }
  }, [visible, height, offset, scrim, slideOut, onHidden]);

  const [handledBack, setHandledBack] = useState(backPresses);
  useEffect(() => {
    if (backPresses === handledBack) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- marks the press as handled
    setHandledBack(backPresses);
    close();
  }, [backPresses, handledBack, close]);

  const measure = (next: number) => {
    const first = height.get() === 0;
    height.set(next);
    if (!first) return;
    offset.set(next);
    offset.set(withSpring(0, openSpring));
    scrim.set(withTiming(1, { duration: scrimFade }));
  };

  const pan = usePanGesture({
    // Downward only; a tap is left to the close button.
    activeOffsetY: swipeSlop,
    failOffsetY: -swipeSlop,
    onUpdate: (event) => {
      'worklet';
      if (!locked) offset.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      const far = event.translationY > height.get() * closeShare;
      const flung = event.velocityY > closeVelocity;
      if (!locked && !event.canceled && (far || flung)) scheduleOnRN(close);
      else offset.set(withSpring(0, openSpring));
    },
  });

  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.get() }));
  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));

  return (
    <View style={styles.fill}>
      <Animated.View style={[styles.scrim, scrimStyle]} />
      {/* The keyboard moves the sheet up instead of covering its fields. */}
      <KeyboardSafeView style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} />
        <Animated.View
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }, slideStyle]}
          onLayout={(event) => measure(event.nativeEvent.layout.height)}
          accessibilityViewIsModal
        >
          <GestureDetector gesture={pan}>
            <View collapsable={false}>
              <View style={styles.handle} />
              <View style={styles.header}>
                <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
                  {title}
                </Text>
                <TouchableOpacity
                  onPress={close}
                  activeOpacity={0.7}
                  style={styles.close}
                  accessibilityRole="button"
                  accessibilityLabel={`Close ${title.toLowerCase()}`}
                >
                  <Icon name="x" color={colors.primaryDark} />
                </TouchableOpacity>
              </View>
            </View>
          </GestureDetector>
          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer}
        </Animated.View>
      </KeyboardSafeView>
    </View>
  );
};

/**
 * A short list of choices that slides up over the screen, and down again when it is closed. Swiping
 * its top down closes it too. Mounts its content each time it opens.
 */
export const BottomSheet: React.FC<BottomSheetProps> = (props) => {
  const { visible } = props;
  /** Stays true until the sheet has slid out. */
  const [mounted, setMounted] = useState(visible);
  const [backPresses, setBackPresses] = useState(0);
  if (visible && !mounted) setMounted(true);
  const unmount = useCallback(() => setMounted(false), []);

  return (
    <Modal
      visible={visible || mounted}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => setBackPresses((count) => count + 1)}
    >
      <SafeAreaProvider>
        {/* A modal is its own window on Android, so it needs its own root for gestures. */}
        <GestureHandlerRootView style={sheetRoot}>
          <Sheet {...props} onHidden={unmount} backPresses={backPresses} />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </Modal>
  );
};

const sheetRoot = { flex: 1 } as const;

const useStyles = createThemedStyles((colors) => ({
  fill: {
    flex: 1,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    // As wide as the app itself on the web.
    maxWidth: Platform.OS === 'web' ? 440 : undefined,
    maxHeight: '80%',
    paddingHorizontal: spacing['2xl'],
    paddingTop: spacing.sm,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
    backgroundColor: colors.background,
  },
  // As on the product details of a flyer.
  handle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: radii.full,
    backgroundColor: colors.sheetHandle,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  title: {
    flexShrink: 1,
    fontSize: 18,
    color: colors.primaryDark,
  },
  close: {
    width: 44,
    height: 44,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
}));
