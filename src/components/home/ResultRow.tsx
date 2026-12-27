import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, shadows, spacing, useTheme, iconSizes } from '../../theme';
import { CachedImage } from '../ui/CachedImage';

interface ResultRowProps {
  title: string;
  detail: string;
  /** Shown on the right. Rows without one get a chevron. */
  price?: string;
  imageUrl?: string;
  /** The franchise's letter and colours, used when there is no picture. */
  brand?: { initial: string; logoBg: string; logoColor: string };
  onPress: () => void;
  accessibilityLabel: string;
}

export const ResultRow: React.FC<ResultRowProps> = ({
  title,
  detail,
  price,
  imageUrl,
  brand,
  onPress,
  accessibilityLabel,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  return (
    <TouchableOpacity
      style={styles.row}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.thumb, brand && { backgroundColor: brand.logoBg }]}>
        {brand ? (
          <Text style={[styles.initial, fonts.bold, { color: brand.logoColor }]}>{brand.initial}</Text>
        ) : (
          <CachedImage source={{ uri: imageUrl }} style={styles.thumbImage} contentFit="contain" />
        )}
      </View>
      <View style={styles.meta}>
        <Text style={[styles.name, fonts.semiBold]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.detail, fonts.regular]} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {price ? (
        <Text style={[styles.price, fonts.bold]}>{price}</Text>
      ) : (
        <Icon name="chevron-right" size={iconSizes.control} color={colors.textMutedDark} />
      )}
    </TouchableOpacity>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: {
    ...shadows.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.surfaceWhite,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  initial: {
    fontSize: 20,
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: 13,
    color: colors.primaryDark,
  },
  detail: {
    fontSize: 11,
    color: colors.textMutedDark,
  },
  price: {
    fontSize: 15,
    color: colors.primaryDark,
  },
}));
