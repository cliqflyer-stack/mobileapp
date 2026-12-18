import { useFonts } from 'expo-font';
import type { TextStyle } from 'react-native';
// Per-weight imports keep the other Inter faces out of the app bundle.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { fontFamilies } from '../theme';

/** Inter text styles. The system font shows, at the same weight, until Inter is ready or if it fails. */
export function useInterFonts(): Record<'regular' | 'semiBold' | 'bold' | 'extraBold', TextStyle> {
  const [loaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  return {
    regular: loaded ? { fontFamily: fontFamilies.interRegular } : { fontWeight: '400' },
    semiBold: loaded ? { fontFamily: fontFamilies.interSemiBold } : { fontWeight: '600' },
    bold: loaded ? { fontFamily: fontFamilies.interBold } : { fontWeight: '700' },
    extraBold: loaded ? { fontFamily: fontFamilies.interExtraBold } : { fontWeight: '800' },
  };
}
