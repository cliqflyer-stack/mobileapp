import React from 'react';
import { View } from 'react-native';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { ThemeOptionRow } from '../components/settings/ThemeOptionRow';
import { createThemedStyles, radii, spacing, useTheme } from '../theme';

/**
 * Account & settings → Appearance (Figma 263:3018), with Light and Dark only. Until the person
 * picks, the app follows the phone, and the radio shows the theme that is in effect.
 */
export const AppearanceScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const styles = useStyles();
  const { scheme, setPreference } = useTheme();
  return (
    <SettingsScreen title="Appearance" subtitle="Choose the look that feels right for you." onBack={onBack}>
      <View style={styles.card} accessibilityRole="radiogroup" accessibilityLabel="Theme">
        <ThemeOptionRow
          icon="sun"
          title="Light"
          subtitle="Warm & easy on the eyes"
          selected={scheme === 'light'}
          onPress={() => setPreference('light')}
        />
        <View style={styles.divider} />
        <ThemeOptionRow
          icon="moon"
          title="Dark"
          subtitle="A darker look for low light"
          selected={scheme === 'dark'}
          onPress={() => setPreference('dark')}
        />
      </View>
    </SettingsScreen>
  );
};

const useStyles = createThemedStyles((colors) => ({
  card: {
    marginTop: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii['2xl'],
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  divider: { height: 1, backgroundColor: colors.borderSubtle },
}));
