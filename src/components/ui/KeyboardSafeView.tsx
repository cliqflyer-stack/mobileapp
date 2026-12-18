import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

interface KeyboardSafeViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** False leaves the layout alone, for content that handles the keyboard itself. */
  enabled?: boolean;
}

/**
 * Shrinks to the space above the keyboard. Use it for layouts anchored to the bottom or with a fixed
 * canvas; screens that scroll should use KeyboardSafeScrollView.
 */
export const KeyboardSafeView: React.FC<KeyboardSafeViewProps> = ({ children, style, enabled }) => (
  // Android is edge-to-edge, so the window no longer resizes for the keyboard: it needs padding too.
  <KeyboardAvoidingView style={[styles.flex, style]} behavior="padding" enabled={enabled}>
    {children}
  </KeyboardAvoidingView>
);

export interface KeyboardSafeScrollViewProps extends ScrollViewProps {
  /** Style of the box around the list. */
  containerStyle?: StyleProp<ViewStyle>;
  /** A ScrollView replacement, e.g. one wired into a gesture. */
  ScrollComponent?: React.ComponentType<ScrollViewProps & { ref?: React.Ref<React.ComponentRef<typeof ScrollView>> }>;
  /** Passed on to the list, for scrolling it from code. */
  ref?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}

/**
 * A ScrollView whose whole content stays reachable while the keyboard is open, with the focused
 * field kept in view.
 */
export const KeyboardSafeScrollView: React.FC<KeyboardSafeScrollViewProps> = ({
  containerStyle,
  ScrollComponent = ScrollView,
  style,
  ...rest
}) => (
  // iOS insets the list natively and scrolls to the focused field. Android does the same scroll
  // itself once the list gets shorter, so only Android needs the padding.
  <KeyboardSafeView style={containerStyle} enabled={Platform.OS !== 'ios'}>
    <ScrollComponent
      style={[styles.flex, style]}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      {...rest}
    />
  </KeyboardSafeView>
);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
