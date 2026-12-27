import React, { RefObject, useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedSvgXml } from './ThemedSvgXml';
import { BlurView } from 'expo-blur';
import { createThemedStyles, radii, shadows, tabBarMotion, useTheme } from '../../theme';
import { useInterFonts } from '../../hooks/useInterFonts';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { Icon, type IconName } from './Icon';
import { swippeAi } from './tabIcons';
import { useTourTarget } from '../tour/TourTargets';

export type TabKey = 'explore' | 'list' | 'ai' | 'account';

const TABS: { key: TabKey; label: string; icon: IconName | 'swippe-ai' }[] = [
  { key: 'explore', label: 'Explore', icon: 'compass' },
  { key: 'list', label: 'List', icon: 'list-checks' },
  { key: 'ai', label: 'SwippeAI', icon: 'swippe-ai' },
  { key: 'account', label: 'Account', icon: 'user-round' },
];

/** Recolours the SwippeAI mark's strokes for the active and inactive states. */
const tint = (xml: string, color: string) => xml.replace(/stroke="#[0-9A-Fa-f]{6}"/g, `stroke="${color}"`);

/** Figma 370:49 */
const BAR = { width: 308, height: 67, padding: 12, gap: 4, capsuleWidth: 75, capsuleHeight: 58, minBottom: 24 };
/** Icon, label and marker stacked, with the space between them. */
const ITEM = { icon: 20, label: 12, markerWidth: 18, markerHeight: 3, gap: 5 };
const CAPSULE_TOP = (BAR.height - BAR.capsuleHeight) / 2;
const ITEM_HEIGHT = ITEM.icon + ITEM.gap + ITEM.label + ITEM.gap + ITEM.markerHeight;
/** Where the marker sits inside the capsule, matching the space each tab keeps for it. */
const MARKER_TOP = (BAR.height - ITEM_HEIGHT) / 2 + ITEM_HEIGHT - ITEM.markerHeight - CAPSULE_TOP;
const SLIDE = { duration: tabBarMotion.slideDuration, easing: Easing.bezier(...tabBarMotion.easing) };

/** Backdrop blur strength, 1-100. */
const BLUR_INTENSITY = 40;
/** Below Android 12 the native blur is too slow to use, so those devices get the plain fill. */
const PLATFORM_CAN_BLUR = Platform.OS !== 'android' || Number(Platform.Version) >= 31;

/** Space the bar takes at the bottom of the screen, for content that must stay above it. */
export function useTabBarClearance(): number {
  return BAR.height + Math.max(useSafeAreaInsets().bottom, BAR.minBottom);
}

interface FloatingTabBarProps {
  activeTab?: TabKey;
  onTabPress?: (tab: TabKey) => void;
  /** The BlurTargetView holding what scrolls behind the bar. Android can only blur that. */
  blurTarget?: RefObject<React.ComponentRef<typeof View> | null>;
  /** Slides the bar off the bottom of the screen. */
  hidden?: boolean;
}

export const FloatingTabBar: React.FC<FloatingTabBarProps> = ({
  activeTab = 'explore',
  onTabPress,
  blurTarget,
  hidden = false,
}) => {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const fonts = useInterFonts();
  const hasBackdropBlur = PLATFORM_CAN_BLUR && (Platform.OS !== 'android' || !!blurTarget);

  // The first-time tour points at these two.
  const listTarget = useTourTarget('list');
  const aiTarget = useTourTarget('ai');
  const reduceMotion = useReduceMotion();
  const { width: windowWidth } = useWindowDimensions();
  const [barWidth, setBarWidth] = useState(() => Math.min(BAR.width, windowWidth * 0.92));
  const tabWidth = (barWidth - 2 * BAR.padding - (TABS.length - 1) * BAR.gap) / TABS.length;
  const bottom = Math.max(insets.bottom, BAR.minBottom);
  // Far enough down that the drop shadow leaves the screen too.
  const hiddenOffset = BAR.height + bottom + BAR.minBottom;

  const activeIndex = TABS.findIndex((tab) => tab.key === activeTab);
  const position = useSharedValue(activeIndex);
  const offset = useSharedValue(hidden ? hiddenOffset : 0);

  useEffect(() => {
    position.value = reduceMotion ? activeIndex : withTiming(activeIndex, SLIDE);
  }, [activeIndex, reduceMotion, position]);

  useEffect(() => {
    const target = hidden ? hiddenOffset : 0;
    offset.value = reduceMotion ? target : withTiming(target, SLIDE);
  }, [hidden, hiddenOffset, reduceMotion, offset]);

  const dockStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const capsuleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          BAR.padding + (tabWidth - BAR.capsuleWidth) / 2 + position.value * (tabWidth + BAR.gap),
      },
    ],
  }));

  return (
    <Animated.View
      style={[styles.dockContainer, { bottom }, dockStyle]}
      pointerEvents={hidden ? 'none' : 'box-none'}
      aria-hidden={hidden}
    >
      <View
        style={styles.tabBar}
        accessibilityRole="tablist"
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
      >
        {hasBackdropBlur && (
          <BlurView
            tint={scheme}
            intensity={BLUR_INTENSITY}
            blurTarget={blurTarget}
            blurMethod="dimezisBlurViewSdk31Plus"
            style={styles.glassLayer}
          />
        )}
        <View
          style={[styles.glassLayer, hasBackdropBlur ? styles.glassFill : styles.solidFill]}
          pointerEvents="none"
        />
        <View style={styles.capsuleClip} pointerEvents="none">
          <Animated.View style={[styles.capsule, capsuleStyle]}>
            <View style={styles.activeMarker} />
          </Animated.View>
        </View>
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          const color = isActive ? colors.primary : colors.primaryDark;

          return (
            <TouchableOpacity
              key={tab.key}
              {...(tab.key === 'list' ? listTarget : tab.key === 'ai' ? aiTarget : null)}
              onPress={() => onTabPress?.(tab.key)}
              activeOpacity={0.8}
              style={styles.tabButton}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              aria-selected={isActive} // react-native-web ignores accessibilityState
              accessibilityLabel={`${tab.label} tab`}
            >
              <View style={styles.iconBox}>
                {tab.icon === 'swippe-ai' ? (
                  // Already in the theme's colour; the lime diamond is the same in both themes.
                  <ThemedSvgXml keepColors xml={tint(swippeAi, color)} />
                ) : (
                  <Icon name={tab.icon} size={ITEM.icon} color={color} />
                )}
              </View>
              <Text
                style={[styles.tabLabel, isActive ? fonts.bold : fonts.semiBold, { color }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {tab.label}
              </Text>
              {/* Kept on every tab, so icons and labels never move when the selection does. */}
              <View style={styles.markerSlot} />
            </TouchableOpacity>
          );
        })}
      </View>
    </Animated.View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  dockContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 999,
  },
  tabBar: {
    flexDirection: 'row',
    gap: BAR.gap,
    width: BAR.width,
    maxWidth: '92%',
    height: BAR.height,
    paddingHorizontal: BAR.padding,
    borderRadius: radii.full,
    ...shadows.dock,
  },
  // Clipped here rather than on tabBar, so the bar keeps its drop shadow.
  glassLayer: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.tabBarRim,
    overflow: 'hidden',
  },
  glassFill: {
    backgroundColor: colors.tabBarGlassFill,
  },
  solidFill: {
    backgroundColor: colors.tabBarSolidFill,
  },
  tabButton: {
    flex: 1,
    height: BAR.height,
    alignItems: 'center',
    justifyContent: 'center',
    gap: ITEM.gap,
  },
  // Keeps the capsule's shadow inside the bar, as in Figma.
  capsuleClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  capsule: {
    position: 'absolute',
    top: CAPSULE_TOP,
    left: 0,
    alignItems: 'center',
    width: BAR.capsuleWidth,
    height: BAR.capsuleHeight,
    borderRadius: radii.full,
    backgroundColor: colors.tabCapsule,
    ...shadows.dock,
  },
  iconBox: {
    width: ITEM.icon,
    height: ITEM.icon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    lineHeight: ITEM.label,
  },
  markerSlot: {
    height: ITEM.markerHeight,
  },
  activeMarker: {
    position: 'absolute',
    top: MARKER_TOP,
    width: ITEM.markerWidth,
    height: ITEM.markerHeight,
    borderRadius: ITEM.markerHeight,
    backgroundColor: colors.accentLime,
  },
}));
