import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../../theme';

/** Dark status bar text on the light theme, light text on the dark one. */
export const ThemedStatusBar: React.FC = () => {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
};
