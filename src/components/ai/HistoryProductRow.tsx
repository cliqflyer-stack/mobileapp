import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { formatPrice, ListProduct, unitLabel } from '../../data/listData';
import { resolveMediaUri } from '../../services/api';
import { createThemedStyles, aiHome, fontFamilies, spacing, useTheme, iconSizes } from '../../theme';
import { CachedImage } from '../ui/CachedImage';
import { Grayscale } from '../ui/Grayscale';

const { results, touchTarget } = aiHome;
/** Grows the buttons to the 44pt minimum touch target without changing how they look. */
const hitSlop = { top: (touchTarget - results.addHeight) / 2, bottom: (touchTarget - results.addHeight) / 2 };

const INACTIVE_NOTE = { ended: 'Offer ended', upcoming: 'Offer not active yet' } as const;

interface HistoryProductRowProps {
  product: ListProduct;
  isAdded: boolean;
  onViewFlyer: (flyerId: string, productId: string) => void;
  onToggleAdd: (product: ListProduct) => void;
}

/** A product found by an earlier search. Without an active flyer it is grey and can't be used. */
export const HistoryProductRow: React.FC<HistoryProductRowProps> = ({
  product,
  isAdded,
  onViewFlyer,
  onToggleAdd,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [imageFailed, setImageFailed] = useState(false);
  const { name, brand, flyerId, offerStatus, priceCents, currency } = product;
  const note = offerStatus === 'current' ? null : INACTIVE_NOTE[offerStatus];
  const inactive = note !== null || flyerId === null;
  const title = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
  const details = [product.merchantName, product.city, unitLabel(product.unit)].filter(Boolean).join(' · ');

  return (
    <View style={styles.row}>
      <Grayscale active={inactive} style={styles.thumb}>
        {imageFailed || !product.imageUrl ? (
          <Icon name="image" size={results.type.heading} color={colors.aiTextMuted} />
        ) : (
          <CachedImage
            source={{ uri: resolveMediaUri(product.imageUrl) }}
            style={styles.image}
            contentFit="contain"
            onError={() => setImageFailed(true)}
            accessibilityIgnoresInvertColors
          />
        )}
      </Grayscale>

      <View style={styles.meta}>
        <Text style={[styles.name, inactive && styles.muted]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.details} numberOfLines={1}>
          {details}
        </Text>
        <View style={styles.priceRow}>
          <Text style={[styles.price, inactive && styles.muted]}>
            {priceCents === null ? 'No price on the flyer' : `${formatPrice(priceCents)} ${currency}`}
          </Text>
          {note ? <Text style={styles.note}>{note}</Text> : null}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            onPress={() => flyerId && onViewFlyer(flyerId, product.productId)}
            disabled={inactive}
            activeOpacity={0.7}
            hitSlop={hitSlop}
            style={[styles.button, styles.viewFlyer, inactive && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={`View flyer with ${title}`}
            accessibilityState={{ disabled: inactive }}
          >
            <Icon name="newspaper" size={iconSizes.small} color={colors.aiButton} />
            <Text style={styles.viewFlyerText}>View flyer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onToggleAdd(product)}
            disabled={inactive}
            activeOpacity={0.8}
            hitSlop={hitSlop}
            style={[styles.button, styles.add, isAdded && styles.added, inactive && styles.disabled]}
            accessibilityRole="button"
            accessibilityLabel={isAdded ? `${title} added to list` : `Add ${title} to list`}
            accessibilityState={{ selected: isAdded, disabled: inactive }}
          >
            {isAdded ? (
              <Icon name="check" size={results.type.small} color={colors.surfaceWhite} />
            ) : (
              <Icon name="plus" size={iconSizes.small} color={colors.aiButton} />
            )}
            <Text style={[styles.addText, isAdded && styles.addedText]}>{isAdded ? 'Added' : 'Add item'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  row: { flexDirection: 'row', gap: spacing.md },
  thumb: {
    width: results.thumbWidth,
    height: results.thumbHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: results.thumbRadius,
    backgroundColor: colors.aiThumbBg,
  },
  image: { width: '90%', height: '90%' },
  meta: { flex: 1, gap: spacing.xs },
  name: { fontFamily: fontFamilies.interBold, fontSize: results.type.title, lineHeight: 18, color: colors.aiInk },
  muted: { color: colors.aiTextMuted },
  details: { fontFamily: fontFamilies.interRegular, fontSize: results.type.small, color: colors.aiTextMuted },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
  price: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.body, color: colors.aiInk },
  note: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.small, color: colors.error },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  button: {
    minHeight: results.addHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: results.addRadius,
  },
  viewFlyer: { borderWidth: 1, borderColor: colors.aiBorder },
  viewFlyerText: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.small, color: colors.aiButton },
  add: { backgroundColor: colors.aiAddPill },
  added: { backgroundColor: colors.aiButton },
  addText: { fontFamily: fontFamilies.interBold, fontSize: results.type.small, color: colors.aiInk },
  addedText: { color: colors.surfaceWhite },
  disabled: { opacity: 0.4 },
}));
