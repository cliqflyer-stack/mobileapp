import React from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet } from 'react-native';
import { useTheme } from '../../theme';

const LOGO_ASPECT_RATIO = 104 / 32; // Figma wordmark viewBox

interface BrandLogoProps {
  height?: number;
  width?: number;
  variant?: 'default' | 'white';
  style?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  height = 28,
  width,
  variant = 'default',
  style,
  accessibilityLabel = 'Swippe',
}) => {
  // The dark wordmark disappears on dark backgrounds, so dark mode uses the white one.
  const { scheme } = useTheme();
  const white = variant === 'white' || scheme === 'dark';
  const calculatedWidth = width ?? Math.round(height * LOGO_ASPECT_RATIO);
  const source =
    white
      ? require('../../../assets/images/logo-white.png')
      : require('../../../assets/images/logo.png');

  return (
    <Image
      source={source}
      style={[
        styles.logo,
        {
          width: calculatedWidth,
          height,
        },
        style,
      ]}
      resizeMode="contain"
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    />
  );
};

const styles = StyleSheet.create({
  logo: {
    backgroundColor: 'transparent',
  },
});
