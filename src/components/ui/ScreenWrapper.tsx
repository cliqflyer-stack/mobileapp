import React from 'react';
import { View, ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarClearance } from './FloatingTabBar';
import { ThemedStatusBar } from './ThemedStatusBar';
import { createThemedStyles, spacing } from '../../theme';
import {
  KeyboardSafeScrollView,
  KeyboardSafeScrollViewProps,
  KeyboardSafeView,
} from './KeyboardSafeView';

interface ScreenWrapperProps {
  children: React.ReactNode;
  scrollable?: boolean;
  /** Runs static content to the bottom edge of the screen, under the home indicator. */
  fullBleedBottom?: boolean;
  /** For scrolling pages with the tab bar: their end scrolls clear of it. */
  clearsTabBar?: boolean;
  contentContainerStyle?: ViewStyle;
  style?: ViewStyle;
  /** Stays in place above the scrolling content. */
  header?: React.ReactNode;
  /** Extra props for the scroll view, such as a ref or a scroll handler. */
  scrollProps?: KeyboardSafeScrollViewProps;
}

export const ScreenWrapper: React.FC<ScreenWrapperProps> = ({
  children,
  scrollable = true,
  fullBleedBottom = false,
  clearsTabBar = false,
  contentContainerStyle,
  style,
  header,
  scrollProps,
}) => {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();
  return (
    <SafeAreaView
      style={[styles.safeArea, style]}
      // Scrolling content runs behind the tab bar and the home indicator instead of stopping at an edge there.
      edges={scrollable || fullBleedBottom ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
    >
      <ThemedStatusBar />
      {header}
      {scrollable ? (
        <KeyboardSafeScrollView
          {...scrollProps}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
        >
          {children}
          {/* Lets the end of the page scroll clear of the home indicator and the tab bar. */}
          <View style={[styles.homeIndicatorSpacer, { marginBottom: clearsTabBar ? tabBarClearance : insets.bottom }]} />
        </KeyboardSafeScrollView>
      ) : (
        <KeyboardSafeView>
          <View style={[styles.flex, styles.staticContent, contentContainerStyle]}>
            {children}
            {fullBleedBottom ? null : <View style={styles.homeIndicatorSpacer} />}
          </View>
        </KeyboardSafeView>
      )}
    </SafeAreaView>
  );
};

const useStyles = createThemedStyles((colors) => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  staticContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
  },
  homeIndicatorSpacer: {
    height: 16,
  },
}));
