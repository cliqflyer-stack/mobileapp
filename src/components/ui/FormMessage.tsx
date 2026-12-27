import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import { Icon } from './Icon';
import { createThemedStyles, radii, spacing, useTheme, type Palette } from '../../theme';

interface FormMessageProps {
  tone: 'error' | 'success' | 'info';
  message: string;
  style?: ViewStyle;
}

const tones = (colors: Palette) =>
  ({
    error: { bg: colors.dealChipBg, fg: colors.error, icon: 'circle-alert' },
    success: { bg: colors.sageContainer, fg: colors.success, icon: 'circle-check' },
    info: { bg: colors.sageContainer, fg: colors.primaryDark, icon: 'info' },
  }) as const;

/** An inline status banner. Announced by screen readers when it appears. */
export const FormMessage: React.FC<FormMessageProps> = ({ tone, message, style }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const t = tones(colors)[tone];
  return (
    <View
      style={[styles.container, { backgroundColor: t.bg }, style]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon name={t.icon} color={t.fg} />
      <Text style={[styles.text, { color: t.fg }]}>{message}</Text>
    </View>
  );
};

const useStyles = createThemedStyles(() => ({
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
}));
