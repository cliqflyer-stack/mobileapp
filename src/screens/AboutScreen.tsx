import React from 'react';
import { Image, Text, View } from 'react-native';
import { SettingsGroup } from '../components/settings/SettingsGroup';
import { SettingsRow } from '../components/settings/SettingsRow';
import { SettingsScreen } from '../components/settings/SettingsScreen';
import { useInterFonts } from '../hooks/useInterFonts';
import { APP_VERSION, openPrivacyPolicy, openTerms } from '../services/support';
import { createThemedStyles, radii, settings, spacing } from '../theme';

export const AboutScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <SettingsScreen title="About & legal" subtitle="App information and important documents." onBack={onBack}>
      <SettingsGroup>
        <View style={styles.app}>
          <Image source={require('../../assets/icon.png')} style={styles.icon} accessible={false} />
          <View style={styles.text}>
            <Text style={[styles.name, fonts.bold]}>Swippe</Text>
            <Text style={[styles.tagline, fonts.regular]}>Weekly flyers and deals near you</Text>
          </View>
        </View>
        <SettingsRow title="Version" value={APP_VERSION} />
      </SettingsGroup>
      <SettingsGroup title="Documents">
        <SettingsRow
          icon="shield"
          title="Privacy Policy"
          subtitle="How we handle your data"
          role="link"
          onPress={() => void openPrivacyPolicy()}
        />
        <SettingsRow
          icon="file-text"
          title="Terms of Use"
          subtitle="The rules for using Swippe"
          role="link"
          onPress={() => void openTerms()}
        />
      </SettingsGroup>
    </SettingsScreen>
  );
};

const useStyles = createThemedStyles((colors) => ({
  app: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md },
  icon: { width: settings.appIcon, height: settings.appIcon, borderRadius: radii.md },
  text: { flex: 1, gap: 2 },
  name: { fontSize: settings.type.name, color: colors.primaryDark },
  tagline: { fontSize: settings.type.small, lineHeight: 16, color: colors.textMutedDark },
}));
