import { Platform, StyleSheet } from 'react-native';
import type { ColorScheme, Palette } from './colors';
import { palettes } from './colors';
import { useTheme } from './ThemeContext';
import { fontFamilies } from './typography';

/** What StyleSheet.create accepts: named style objects. */
type NamedStyles = Parameters<typeof StyleSheet.create>[0];

/** The Inter face for each font weight. app.json builds these into the Android app. */
const FACES: Readonly<Record<string, string>> = {
  '400': fontFamilies.interRegular,
  normal: fontFamilies.interRegular,
  '500': fontFamilies.interMedium,
  '600': fontFamilies.interSemiBold,
  '700': fontFamilies.interBold,
  bold: fontFamilies.interBold,
  '800': fontFamilies.interExtraBold,
  '900': fontFamilies.interExtraBold,
};

/**
 * Some Android phones replace the system font with their own, whose heavier weights are drawn wider
 * than they were measured: the end of the text, even of a price, is cut off. So on Android a weight
 * becomes an Inter face. A face carries its own weight, which is why `fontWeight` goes.
 */
function withOwnFonts<S extends NamedStyles>(styles: S): S {
  if (Platform.OS !== 'android') return styles;
  const entries = Object.entries(styles).map(([name, style]) => {
    const { fontWeight, ...rest } = style as { fontWeight?: string | number; fontFamily?: string };
    const face = fontWeight === undefined || rest.fontFamily ? undefined : FACES[String(fontWeight)];
    return [name, face ? { ...rest, fontFamily: face } : style];
  });
  return Object.fromEntries(entries) as S;
}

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
    const sheet = StyleSheet.create(withOwnFonts(factory(palettes[scheme])));
    cache[scheme] = sheet;
    return sheet;
  };
  return function useThemedStyles() {
    return sheetFor(useTheme().scheme);
  };
}
