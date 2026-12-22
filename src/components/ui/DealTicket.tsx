import React, { useState } from 'react';
import { View, Text, ImageSourcePropType, TouchableOpacity } from 'react-native';
import { CachedImage } from './CachedImage';
import { Icon } from './Icon';
import { createThemedStyles, radii, shadows, spacing, useTheme, iconSizes } from '../../theme';
import { useInterFonts } from '../../hooks/useInterFonts';

export interface DealTicketProps {
  /** Omitted when the deal has no picture. */
  productImage?: ImageSourcePropType;
  storeName: string;
  title: string;
  details: string;
  price: string;
  isAdded?: boolean;
  onAdd?: () => void;
  onPress?: () => void;
}

export const DealTicket: React.FC<DealTicketProps> = ({
  productImage,
  storeName,
  title,
  details,
  price,
  isAdded: controlledAdded,
  onAdd,
  onPress,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [internalAdded, setInternalAdded] = useState(false);
  const isSelected = controlledAdded !== undefined ? controlledAdded : internalAdded;
  const fonts = useInterFonts();

  const handleAddPress = () => {
    if (onAdd) {
      onAdd();
    } else {
      setInternalAdded((prev) => !prev);
    }
  };

  return (
    <View style={styles.cardContainer}>
      {/* Left ticket notch */}
      <View style={styles.leftNotch} />
      {/* Right ticket notch */}
      <View style={styles.rightNotch} />

      <TouchableOpacity
        activeOpacity={onPress ? 0.9 : 1}
        onPress={onPress}
        style={styles.innerContent}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={[title, details, price, storeName].filter(Boolean).join(', ')}
      >
        {/* Product image container */}
        <View style={styles.productImageWrapper}>
          {productImage ? (
            <CachedImage source={productImage} style={styles.productImage} contentFit="contain" />
          ) : (
            <Icon name="tag" size={24} color={colors.textMuted} />
          )}
        </View>

        {/* Offer Details */}
        <View style={styles.offerDetails}>
          {storeName ? (
            <Text style={[styles.storeNameText, fonts.semiBold]} numberOfLines={1}>
              {storeName}
            </Text>
          ) : null}
          <Text style={[styles.productTitleText, fonts.semiBold]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.productDetailsText, fonts.regular]} numberOfLines={1}>
            {details}
          </Text>
          <Text style={[styles.priceText, fonts.bold]}>{price}</Text>
        </View>
      </TouchableOpacity>

      {/* Beside the card's own button, not inside it, so screen readers reach both */}
      <TouchableOpacity
        onPress={handleAddPress}
        activeOpacity={0.7}
        style={styles.actionButton}
        accessibilityRole="button"
        accessibilityLabel={isSelected ? `Remove ${title}` : `Add ${title}`}
        accessibilityState={{ selected: isSelected }}
      >
        {isSelected ? (
          <Icon name="circle-check" size={iconSizes.action} color={colors.primary} />
        ) : (
          <Icon name="circle-plus" size={iconSizes.action} />
        )}
      </TouchableOpacity>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  cardContainer: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radii.xl,
    marginBottom: spacing.lg,
    position: 'relative',
    overflow: 'hidden',
    ...shadows.card,
  },
  leftNotch: {
    position: 'absolute',
    left: -5,
    top: '50%',
    marginTop: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.background,
    zIndex: 10,
  },
  rightNotch: {
    position: 'absolute',
    right: -5,
    top: '50%',
    marginTop: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.background,
    zIndex: 10,
  },
  innerContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    // Keeps the text clear of the add button.
    paddingRight: 14 + 22 + 12,
    gap: 12,
  },
  productImageWrapper: {
    width: 68,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: 68,
    height: 72,
  },
  offerDetails: {
    flex: 1,
    gap: 3,
  },
  storeNameText: {
    fontSize: 10,
    color: colors.primary,
  },
  productTitleText: {
    fontSize: 14,
    color: colors.primaryDark,
    lineHeight: 19,
  },
  productDetailsText: {
    fontSize: 11,
    color: colors.textMutedDark,
    lineHeight: 15,
  },
  priceText: {
    fontSize: 28,
    color: colors.primaryDark,
  },
  // A 44pt target around the 22pt glyph, which stays at the card's top-right corner.
  actionButton: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
