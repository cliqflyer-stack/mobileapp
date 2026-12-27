import React from 'react';
import { ImageSourcePropType, Text, TouchableOpacity, View } from 'react-native';
import { CachedImage } from '../ui/CachedImage';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, shadows, spacing } from '../../theme';

interface FlyerTileProps {
  storeName: string;
  storeInitial: string;
  storeLogoBg: string;
  storeLogoColor?: string;
  /** The flyer's dates. Read out, not shown. */
  flyerSubtitle: string;
  imageSource: ImageSourcePropType;
  onPress: () => void;
}

/** Width over height of the picture. */
const PICTURE_RATIO = 0.89;
const LOGO_SIZE = 32;

/** A small flyer card for a two-column grid: the first page with the store's name under it. */
export const FlyerTile: React.FC<FlyerTileProps> = React.memo(function FlyerTile({
  storeName,
  storeInitial,
  storeLogoBg,
  storeLogoColor,
  flyerSubtitle,
  imageSource,
  onPress,
}) {
  const styles = useStyles();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.9}
      accessibilityRole="button"
      accessibilityLabel={`Open ${storeName} flyer, ${flyerSubtitle}`}
    >
      <View style={styles.picture}>
        <CachedImage source={imageSource} style={styles.image} contentFit="cover" contentPosition="top" />
      </View>
      <View style={styles.footer}>
        <View style={[styles.logo, { backgroundColor: storeLogoBg }]}>
          <Text
            style={[
              styles.logoText,
              fonts.extraBold,
              storeInitial.length > 2 && styles.logoTextLong,
              storeLogoColor ? { color: storeLogoColor } : null,
            ]}
            numberOfLines={1}
            allowFontScaling={false}
          >
            {storeInitial}
          </Text>
        </View>
        <Text style={[styles.name, fonts.bold]} numberOfLines={2}>
          {storeName}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const useStyles = createThemedStyles((colors) => ({
  card: {
    // Fills its row, so neighbours match when one name takes two lines.
    flex: 1,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    overflow: 'hidden',
    ...shadows.card,
  },
  picture: {
    width: '100%',
    aspectRatio: PICTURE_RATIO,
    backgroundColor: colors.backgroundSubtle,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  footer: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  logo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 12,
    color: colors.textInverse,
  },
  // Some stores have a short word here, such as "MART".
  logoTextLong: {
    fontSize: 8,
  },
  name: {
    flex: 1,
    fontSize: 13,
    color: colors.primaryDark,
  },
}));
