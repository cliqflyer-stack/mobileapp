import React, { useState } from 'react';
import { View, Text, ImageSourcePropType, StyleProp, TouchableOpacity, ViewStyle } from 'react-native';
import { CachedImage } from './CachedImage';
import { createThemedStyles, radii, shadows, spacing, useTheme } from '../../theme';
import { useInterFonts } from '../../hooks/useInterFonts';
import { Icon } from './Icon';

export interface FlyerDeal {
  title: string;
  price: string;
}

export interface FlyerCardProps {
  storeName: string;
  storeInitial: string;
  storeLogoBg: string;
  storeLogoColor?: string;
  badgeText?: string;
  badgeVariant?: 'lime' | 'dark';
  flyerSubtitle: string;
  imageSource: ImageSourcePropType;
  imageHeight?: number;
  deals?: FlyerDeal[];
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Header height: 40pt logo plus 12pt above and below. */
const HEADER_HEIGHT = 64;
const HEART_TARGET = 44;

export const FlyerCard: React.FC<FlyerCardProps> = ({
  storeName,
  storeInitial,
  storeLogoBg,
  storeLogoColor = '#FFFFFF',
  badgeText,
  badgeVariant = 'lime',
  flyerSubtitle,
  imageSource,
  imageHeight = 200,
  deals = [],
  isFavorite: controlledFavorite,
  onToggleFavorite,
  onPress,
  style,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [internalFavorite, setInternalFavorite] = useState(false);
  const isFav = controlledFavorite !== undefined ? controlledFavorite : internalFavorite;
  const fonts = useInterFonts();

  const handleFavoritePress = () => {
    if (onToggleFavorite) {
      onToggleFavorite();
    } else {
      setInternalFavorite((prev) => !prev);
    }
  };

  return (
    <View style={[styles.cardContainer, style]}>
      <TouchableOpacity
        activeOpacity={onPress ? 0.95 : 1}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${storeName} flyer, ${flyerSubtitle}`}
      >
        {/* Store Header */}
        <View style={styles.headerRow}>
          <View style={[styles.storeLogoCircle, { backgroundColor: storeLogoBg }]}>
            <Text style={[styles.storeLogoText, fonts.extraBold, { color: storeLogoColor }]}>
              {storeInitial}
            </Text>
          </View>

          <View style={styles.metaContainer}>
            <View style={styles.storeNameRow}>
              <Text style={[styles.storeNameText, fonts.bold]} numberOfLines={1}>
                {storeName}
              </Text>
              {!!badgeText && (
                <View
                  style={[
                    styles.badgePill,
                    badgeVariant === 'dark' ? styles.badgeDark : styles.badgeLime,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      fonts.bold,
                      badgeVariant === 'dark' ? styles.badgeTextDark : styles.badgeTextLime,
                    ]}
                    numberOfLines={1}
                  >
                    {badgeText}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.subtitleText, fonts.regular]} numberOfLines={1}>
              {flyerSubtitle}
            </Text>
          </View>
        </View>

        {/* Flyer Image Container */}
        <View style={[styles.imageWrapper, { height: imageHeight }]}>
          <CachedImage
            source={imageSource}
            style={styles.flyerImage}
            contentFit="cover"
            contentPosition="top"
          />
        </View>

        {/* Deal Strip (Chips) */}
        {deals.length > 0 && (
          <View style={styles.dealsStrip}>
            {deals.map((deal, index) => (
              <View key={index} style={styles.dealChip}>
                <Text style={[styles.dealTitle, fonts.bold]} numberOfLines={1}>
                  {deal.title}
                </Text>
                <Text style={[styles.dealPrice, fonts.extraBold]}>{deal.price}</Text>
              </View>
            ))}
          </View>
        )}
      </TouchableOpacity>

      {/* A sibling of the card button, so screen readers can reach both. */}
      <TouchableOpacity
        onPress={handleFavoritePress}
        activeOpacity={0.7}
        style={styles.favoriteButton}
        accessibilityRole="button"
        accessibilityState={{ selected: isFav }}
        accessibilityLabel={`Favorite ${storeName}`}
      >
        <Icon name="heart" filled={isFav} color={isFav ? colors.favourite : colors.iconOutline} />
      </TouchableOpacity>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  cardContainer: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    overflow: 'hidden',
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  headerRow: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 14,
    // Leaves room for the heart.
    paddingRight: 44,
  },
  storeLogoCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeLogoText: {
    fontSize: 16,
  },
  metaContainer: {
    flex: 1,
    gap: 1,
  },
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeNameText: {
    flexShrink: 1,
    fontSize: 15,
    color: colors.primaryDark,
  },
  badgePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  badgeLime: {
    backgroundColor: colors.accentLime,
  },
  badgeDark: {
    backgroundColor: colors.primaryDark,
  },
  badgeText: {
    fontSize: 9,
  },
  badgeTextLime: {
    color: colors.textOnLime,
  },
  badgeTextDark: {
    color: colors.accentOnFill,
  },
  subtitleText: {
    fontSize: 11,
    color: colors.textMutedDark,
  },
  favoriteButton: {
    position: 'absolute',
    top: (HEADER_HEIGHT - HEART_TARGET) / 2,
    right: 2,
    width: HEART_TARGET,
    height: HEART_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageWrapper: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.backgroundSubtle,
  },
  flyerImage: {
    width: '100%',
    height: '100%',
  },
  dealsStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 8,
    rowGap: 6,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
  },
  dealChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
    backgroundColor: colors.dealChipBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  dealTitle: {
    flexShrink: 1,
    maxWidth: 140,
    fontSize: 11,
    color: colors.dealChipText,
  },
  dealPrice: {
    fontSize: 11,
    color: colors.primaryDark,
  },
}));
