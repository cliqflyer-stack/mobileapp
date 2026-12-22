import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { palettes, type ColorScheme, type Palette } from './colors';

/** The person's choice in Account & settings → Appearance. Not personal data. */
const STORAGE_KEY = 'swippe:theme';

export interface ThemeValue {
  /** The theme in effect: the saved choice, or the phone's setting when there is none. */
  scheme: ColorScheme;
  colors: Palette;
  /** `null` until the person picks Light or Dark: the app follows the phone until then. */
  preference: ColorScheme | null;
  setPreference: (scheme: ColorScheme) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

const isScheme = (value: unknown): value is ColorScheme => value === 'light' || value === 'dark';

/** Lets the OS draw alerts, the keyboard and pickers in the same theme. Web has no such API. */
function applyNativeScheme(preference: ColorScheme | null) {
  if (Platform.OS === 'web') return;
  try {
    Appearance.setColorScheme(preference ?? 'auto');
  } catch {
    // Older native builds without the override: the app's own colours still follow.
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const device = useColorScheme();
  const [preference, setPreferenceState] = useState<ColorScheme | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        const choice = isScheme(saved) ? saved : null;
        applyNativeScheme(choice);
        setPreferenceState(choice);
      })
      .catch(() => {
        // Unreadable storage: follow the phone.
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((scheme: ColorScheme) => {
    applyNativeScheme(scheme);
    setPreferenceState(scheme);
    AsyncStorage.setItem(STORAGE_KEY, scheme).catch(() => {
      // The choice still applies for this session.
    });
  }, []);

  const scheme: ColorScheme = preference ?? (device === 'dark' ? 'dark' : 'light');
  const colors = palettes[scheme];

  useEffect(() => {
    // The window behind the app, seen during rotation and screen transitions.
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [colors.background]);

  const value = useMemo<ThemeValue>(
    () => ({ scheme, colors, preference, setPreference }),
    [scheme, colors, preference, setPreference],
  );

  // The saved choice is read before anything draws, so the wrong theme never flashes. The native
  // splash stays up until the app hides it, so this wait is never a blank screen.
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
