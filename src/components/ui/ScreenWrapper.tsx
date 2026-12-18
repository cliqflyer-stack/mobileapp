import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, spacing } from '../../theme';
import {
  KeyboardSafeScrollView,
  KeyboardSafeScrollViewProps,
  KeyboardSafeView,
} from './KeyboardSafeView';

interface ScreenWrapperProps {
  children: React.ReactNode;
  scrollable?: boolean;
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
  contentContainerStyle,
  style,
  header,
  scrollProps,
}) => {
  return (
    <SafeAreaView style={[styles.safeArea, style]} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="dark" />
      {header}
      {scrollable ? (
        <KeyboardSafeScrollView
          {...scrollProps}
          contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
          showsVerticalScrollIndicator={false}
        >
          {children}
          {/* Home indicator bar spacer */}
          <View style={styles.homeIndicatorSpacer} />
        </KeyboardSafeScrollView>
      ) : (
        <KeyboardSafeView>
          <View style={[styles.flex, styles.staticContent, contentContainerStyle]}>
            {children}
            <View style={styles.homeIndicatorSpacer} />
          </View>
        </KeyboardSafeView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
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
});
