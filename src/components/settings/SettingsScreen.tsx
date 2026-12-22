import React from 'react';
import { Text, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, settings, spacing } from '../../theme';
import { BackLink, BrandLogo, ScreenWrapper } from '../ui';

interface SettingsScreenProps {
  title: string;
  subtitle: string;
  onBack: () => void;
  /** The screen Back leads to. */
  backLabel?: string;
  children: React.ReactNode;
}

/** The frame of every screen opened from Account & settings: Back, the logo and a title. */
export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  title,
  subtitle,
  onBack,
  backLabel = 'Account & settings',
  children,
}) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <ScreenWrapper contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <BackLink onPress={onBack} label={backLabel} />
        <BrandLogo height={32} />
      </View>
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header">
        {title}
      </Text>
      <Text style={[styles.subtitle, fonts.regular]}>{subtitle}</Text>
      {children}
    </ScreenWrapper>
  );
};

const useStyles = createThemedStyles((colors) => ({
  content: { paddingHorizontal: settings.gutter },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 56,
  },
  title: { fontSize: settings.type.title, color: colors.primaryDark, marginTop: spacing.sm },
  subtitle: {
    fontSize: settings.type.body,
    lineHeight: 19,
    color: colors.textMutedDark,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
}));
