import React from 'react';
import { Text, View } from 'react-native';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, search, shadows } from '../../theme';
import { CachedImage } from './CachedImage';

interface StoreLogoProps {
  /** Shown on the store's own colour while it has no logo. */
  initial: string;
  logoBg: string;
  logoColor: string;
  logoUrl?: string;
  size?: number;
}

/** A store chain's round logo. Decoration: the button around it says the store's name. */
export const StoreLogo: React.FC<StoreLogoProps> = ({
  initial,
  logoBg,
  logoColor,
  logoUrl,
  size = search.storeLogo,
}) => {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <View style={[styles.circle, { width: size, height: size }, logoUrl ? null : { backgroundColor: logoBg }]}>
      {logoUrl ? (
        <CachedImage source={{ uri: logoUrl }} style={styles.image} contentFit="contain" />
      ) : (
        // Part of the picture, so it stays inside the circle whatever the text size.
        <Text style={[fonts.extraBold, { color: logoColor, fontSize: size * Math.min(INITIAL, 1 / initial.length) }]} allowFontScaling={false}>
          {initial}
        </Text>
      )}
    </View>
  );
};

/** Height of the initial against the circle. Some stores have a short word here, which gets smaller to fit. */
const INITIAL = 0.4;

const useStyles = createThemedStyles((colors) => ({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radii.full,
    // Logos are drawn for a white background, also in the dark theme.
    backgroundColor: colors.textOnBrand,
    ...shadows.card,
  },
  image: { width: '100%', height: '100%' },
}));
