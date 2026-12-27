import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import * as SplashScreen from 'expo-splash-screen';
import { createThemedStyles, splashMotion, useTheme } from '../../theme';
import { DIAMOND_BOX, LOGO_VIEWBOX, THE_PATHS, WORDMARK_PATHS } from './logoPaths';
import { SplashPattern } from './SplashPattern';

// Keep the native splash up until this overlay has drawn its first frame. Called while the
// module loads, which is before the first render, as the Expo docs require.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden, or not supported on this platform.
});

// Android would fade the native splash out over this overlay, whose logo is growing meanwhile: it
// would seem to jump to a bigger size once the native one is gone. Without the fade there is one logo.
if (Platform.OS === 'android') SplashScreen.setOptions({ duration: 0 });

// The logo starts at the size and place of the native splash image on each platform, then zooms in.
// It is laid out at its final size and scaled down to start with, so it ends up sharp.
const IS_ANDROID = Platform.OS === 'android';
const NATIVE_LOGO_WIDTH = IS_ANDROID ? splashMotion.androidLogoWidth : splashMotion.logoWidth;
const LOGO_WIDTH = NATIVE_LOGO_WIDTH * splashMotion.logoZoom;
/** The scale at which the logo is exactly as big as in the native splash image. */
const START_SCALE = 1 / splashMotion.logoZoom;
/** Nothing moves until the native splash is out of the way. */
const MOTION_DELAY = IS_ANDROID ? splashMotion.androidHandover : 0;
/** How far above the exact center the logo sits. Android's native logo is centered. */
const LOGO_LIFT = IS_ANDROID ? 0 : splashMotion.logoLift;
const SCALE = LOGO_WIDTH / LOGO_VIEWBOX.width;
const LOGO_HEIGHT = LOGO_VIEWBOX.height * SCALE;

// The logo's corner mark is a rounded square standing on a corner (turned 45 degrees). DIAMOND_BOX
// is its bounding box in that pose; rounding the corners shaves a little off the point of each
// corner, which is why the side is a bit more than box / sqrt(2).
const SQUARE_RADIUS_RATIO = 0.11;
const SQUARE_SIDE = (DIAMOND_BOX.size / (Math.SQRT2 - 2 * (Math.SQRT2 - 1) * SQUARE_RADIUS_RATIO)) * SCALE;
const SQUARE_CENTER_X = (DIAMOND_BOX.x + DIAMOND_BOX.size / 2) * SCALE;
const SQUARE_CENTER_Y = (DIAMOND_BOX.y + DIAMOND_BOX.size / 2) * SCALE;
/** The pose in the native splash image, and where the turn starts. */
const START_ANGLE = 45;
const DEG_TO_RAD = Math.PI / 180;

interface AnimatedSplashProps {
  /** The app has what it needs to show its first screen. */
  ready: boolean;
  /** The splash has faded out completely and can be removed. */
  onFinished: () => void;
}

/**
 * Launch screen. The first frame is identical to the native splash (lime background, complete
 * logo, leaning like the reference video, at the same size and position), so the hand-off is
 * invisible. On Android the logo is smaller and centered, because the system would crop a bigger
 * native one. From there the logo zooms in smoothly about its own center. The square in its corner
 * turns slowly and steadily, with a soft shadow that keeps pointing the same way on screen, while
 * faint doodles fade in on the background. With reduce motion on, nothing moves. Once the app is
 * ready and the minimum time has passed, the screen dissolves to reveal the app.
 */
export const AnimatedSplash: React.FC<AnimatedSplashProps> = ({ ready, onFinished }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [laidOut, setLaidOut] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const exiting = useRef(false);

  /** Degrees turned since the start pose; loops every 90 because a square repeats. */
  const spin = useSharedValue(0);
  /** START_SCALE -> 1: the logo zooms in. */
  const zoom = useSharedValue(START_SCALE);
  /** 0 -> 1: the shadow and the background doodles appear. */
  const shadowIn = useSharedValue(0);
  const patternIn = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => active && setReduceMotion(value))
      .catch(() => active && setReduceMotion(false));
    return () => {
      active = false;
    };
  }, []);

  // Start once the first frame is on screen and we know whether to animate.
  const started = laidOut && reduceMotion !== null;
  useEffect(() => {
    if (!started) return;
    SplashScreen.hideAsync().catch(() => {
      // Already hidden.
    });
    if (reduceMotion) {
      // Nothing moves and nothing fades: the finished picture is there at once.
      shadowIn.value = 1;
      patternIn.value = 1;
    } else {
      // Constant speed, restarting every quarter turn (which looks identical).
      spin.value = withDelay(
        MOTION_DELAY,
        withRepeat(
          withTiming(90, { duration: splashMotion.squareSpinPeriod, easing: Easing.linear }),
          -1,
          false,
        ),
      );
      zoom.value = withDelay(
        MOTION_DELAY,
        withTiming(1, {
          duration: splashMotion.logoZoomDuration,
          easing: Easing.bezier(...splashMotion.logoZoomEasing),
        }),
      );
      shadowIn.value = withDelay(
        MOTION_DELAY,
        withTiming(1, { duration: splashMotion.squareShadowIn, easing: Easing.out(Easing.quad) }),
      );
      patternIn.value = withDelay(
        MOTION_DELAY,
        withTiming(1, { duration: splashMotion.patternIn, easing: Easing.out(Easing.quad) }),
      );
    }
    const timer = setTimeout(
      () => setMinElapsed(true),
      reduceMotion ? splashMotion.minVisibleReducedMotion : splashMotion.minVisible + MOTION_DELAY,
    );
    return () => clearTimeout(timer);
  }, [started, reduceMotion, spin, zoom, shadowIn, patternIn]);

  const finish = useCallback(() => onFinished(), [onFinished]);

  useEffect(() => {
    if (!ready || !minElapsed || exiting.current) return;
    exiting.current = true;
    opacity.value = withTiming(0, { duration: splashMotion.fadeOut, easing: Easing.inOut(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(finish);
    });
  }, [ready, minElapsed, opacity, finish]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  // Turns and grows about the logo's own center, taking the square and its shadow along.
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-splashMotion.logoTilt}deg` }, { scale: zoom.value }],
  }));

  const squareStyle = useAnimatedStyle(() => {
    const angle = START_ANGLE + spin.value;
    // The logo is tilted counter-clockwise, so on screen the square is that much further round
    // the other way (screen angles run clockwise).
    const rad = (angle - splashMotion.logoTilt) * DEG_TO_RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    // A box-shadow offset is measured in the box's own (turning) frame. Rotating the wanted
    // on-screen offset backwards by the same angle keeps the shadow pointing down and to the right.
    const { offsetX: dx, offsetY: dy, blur, opacity: strength } = splashMotion.squareShadow;
    return {
      transform: [{ rotate: `${angle}deg` }],
      boxShadow: [
        {
          offsetX: dx * cos + dy * sin,
          offsetY: -dx * sin + dy * cos,
          blurRadius: blur,
          color: `rgba(${colors.brandInkRgb}, ${strength * shadowIn.value})`,
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.root, rootStyle]}
      onLayout={() => setLaidOut(true)}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Swippe"
      accessibilityViewIsModal
    >
      <SplashPattern progress={patternIn} />

      <Animated.View style={[styles.logo, logoStyle]}>
        <Svg
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          viewBox={`0 0 ${LOGO_VIEWBOX.width} ${LOGO_VIEWBOX.height}`}
        >
          {WORDMARK_PATHS.map((d, i) => (
            <Path key={`w${i}`} d={d} fill={colors.brandInk} />
          ))}
          {THE_PATHS.map((d, i) => (
            <Path key={`t${i}`} d={d} fill={colors.brandWhite} />
          ))}
        </Svg>

        <Animated.View pointerEvents="none" style={[styles.square, squareStyle]} />
      </Animated.View>
    </Animated.View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
    // Centers the logo LOGO_LIFT above the middle, like the native image.
    paddingBottom: LOGO_LIFT * 2,
    zIndex: 100,
    elevation: 100,
  },
  logo: {
    width: LOGO_WIDTH,
    height: LOGO_HEIGHT,
  },
  square: {
    position: 'absolute',
    left: SQUARE_CENTER_X - SQUARE_SIDE / 2,
    top: SQUARE_CENTER_Y - SQUARE_SIDE / 2,
    width: SQUARE_SIDE,
    height: SQUARE_SIDE,
    borderRadius: SQUARE_SIDE * SQUARE_RADIUS_RATIO,
    backgroundColor: colors.brandWhite,
  },
}));
