import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../../theme';

interface FormMessageProps {
  tone: 'error' | 'success' | 'info';
  message: string;
  style?: ViewStyle;
}

const TONES = {
  error: { bg: colors.dealChipBg, fg: colors.error, icon: 'alert-circle-outline' },
  success: { bg: colors.sageContainer, fg: colors.success, icon: 'checkmark-circle-outline' },
  info: { bg: colors.sageContainer, fg: colors.primaryDark, icon: 'information-circle-outline' },
} as const;

/** An inline status banner. Announced by screen readers when it appears. */
export const FormMessage: React.FC<FormMessageProps> = ({ tone, message, style }) => {
  const t = TONES[tone];
  return (
    <View
      style={[styles.container, { backgroundColor: t.bg }, style]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name={t.icon} size={20} color={t.fg} />
      <Text style={[styles.text, { color: t.fg }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  text: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
});
