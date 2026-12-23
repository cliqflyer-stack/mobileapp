import React from 'react';
import { StyleSheet } from 'react-native';
import { settings } from '../../theme';
import { PageHeader, ScreenWrapper } from '../ui';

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
  return (
    <ScreenWrapper contentContainerStyle={styles.content}>
      <PageHeader title={title} subtitle={subtitle} onBack={onBack} backLabel={backLabel} />
      {children}
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  content: { paddingHorizontal: settings.gutter },
});
