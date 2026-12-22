import { StyleSheet } from 'react-native';
import type { ColorScheme, Palette } from './colors';
import { palettes } from './colors';
import { useTheme } from './ThemeContext';

/** What StyleSheet.create accepts: named style objects. */
type NamedStyles = Parameters<typeof StyleSheet.create>[0];

/**
 * `StyleSheet.create` for styles that use theme colours. Returns a hook that gives the sheet for
 * the theme in effect. Each theme's sheet is built once, the first time it is needed, and reused.
 *
 *   const useStyles = createThemedStyles((colors) => ({ title: { color: colors.primaryDark } }));
 *   // in the component:
 *   const styles = useStyles();
 */
export function createThemedStyles<S extends NamedStyles>(
  factory: (colors: Palette) => S & NamedStyles,
): () => Readonly<S> {
  const cache: Partial<Record<ColorScheme, Readonly<S>>> = {};
  const sheetFor = (scheme: ColorScheme): Readonly<S> => {
    const cached = cache[scheme];
    if (cached) return cached;
    const sheet = StyleSheet.create(factory(palettes[scheme]));
    cache[scheme] = sheet;
    return sheet;
  };
  return function useThemedStyles() {
    return sheetFor(useTheme().scheme);
  };
}
