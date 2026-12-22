import React, { memo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { untilLabel } from '../../data/dates';
import type { DealOffer } from '../../data/dealData';
import { formatPrice, unitLabel } from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, radii, search, spacing, useTheme, iconSizes } from '../../theme';
import { CachedImage } from '../ui/CachedImage';

interface OfferCardProps {
  offer: DealOffer;
  /** City and distance of the store, when known. */
  place: string;
  inList: boolean;
  onOpen: (offer: DealOffer) => void;
  onOpenFlyer: (offer: DealOffer) => void;
  onToggleList: (offer: DealOffer) => void;
}

/** One offer in the deal results (Figma 370:4). Its three buttons sit side by side for screen readers. */
const OfferCardView: React.FC<OfferCardProps> = ({ offer, place, inList, onOpen, onOpenFlyer, onToggleList }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const unit = unitLabel(offer.unit);
  const price = offer.priceCents === null ? 'See flyer for price' : formatPrice(offer.priceCents);
  const was = offer.regularPriceCents === null ? null : formatPrice(offer.regularPriceCents);
  const until = offer.validTo ? untilLabel(offer.validTo) : null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={[styles.store, fonts.bold]} numberOfLines={1}>
          {offer.merchantName}
        </Text>
        <TouchableOpacity
          onPress={() => onOpenFlyer(offer)}
          activeOpacity={0.7}
          style={styles.flyerLink}
          accessibilityRole="button"
          accessibilityLabel={`See ${offer.name} in the ${offer.merchantName} flyer`}
        >
          <Text style={[styles.flyerText, fonts.semiBold]}>See flyer</Text>
          <Icon name="chevron-right" size={iconSizes.compact} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => onOpen(offer)}
        activeOpacity={0.8}
        style={styles.body}
        accessibilityRole="button"
        accessibilityLabel={[
          offer.name,
          unit,
          price,
          was && `regular ${was}`,
          `at ${offer.merchantName}`,
          place,
          until,
        ]
          .filter(Boolean)
          .join(', ')}
      >
        <View style={styles.thumb}>
          <CachedImage source={{ uri: offer.imageUrl }} style={styles.image} contentFit="contain" />
        </View>
        <View style={styles.details}>
          <Text style={[styles.name, fonts.semiBold]} numberOfLines={2}>
            {offer.name}
          </Text>
          {unit ? (
            <Text style={[styles.meta, fonts.regular]} numberOfLines={2}>
              {unit}
            </Text>
          ) : null}
          <View style={styles.priceRow}>
            {/* Never over two lines: "$4.3" above "9" reads as another price. */}
            <Text
              style={[offer.priceCents === null ? styles.noPrice : styles.price, fonts.bold]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {price}
            </Text>
            {was ? <Text style={[styles.was, fonts.regular]}>{was}</Text> : null}
          </View>
          {place || until ? (
            <Text style={[styles.small, fonts.regular]} numberOfLines={3}>
              {[until, place].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => onToggleList(offer)}
        activeOpacity={0.8}
        style={styles.addTarget}
        accessibilityRole="button"
        accessibilityLabel={inList ? `Remove ${offer.name} from the shopping list` : `Add ${offer.name} to the shopping list`}
        accessibilityState={{ selected: inList }}
      >
        <View style={[styles.add, inList && styles.added]}>
          <Icon name={inList ? 'check' : 'plus'} size={iconSizes.control} color={inList ? colors.textOnLime : colors.textInverse} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

export const OfferCard = memo(OfferCardView);

const PADDING = 14;

const useStyles = createThemedStyles((colors) => ({
  card: {
    paddingHorizontal: PADDING,
    paddingBottom: PADDING,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surfaceWhite,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    minHeight: 48,
  },
  store: {
    flexShrink: 1,
    fontSize: 15,
    color: colors.primary,
  },
  flyerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: search.touch,
  },
  flyerText: {
    fontSize: search.type.small,
    color: colors.primaryDark,
  },
  body: {
    flexDirection: 'row',
    gap: 14,
  },
  thumb: {
    width: search.offerThumb.width,
    height: search.offerThumb.height,
    padding: spacing.xs,
    borderRadius: radii.lg,
    backgroundColor: colors.sageContainer,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  details: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  name: {
    fontSize: search.type.name,
    color: colors.primaryDark,
  },
  meta: {
    fontSize: 13,
    color: colors.textMutedDark,
  },
  // The lower lines stay clear of the add button.
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: spacing.sm,
    paddingRight: search.touch,
  },
  price: {
    fontSize: search.type.price,
    color: colors.primaryDark,
  },
  noPrice: {
    fontSize: search.type.body,
    color: colors.primaryDark,
  },
  was: {
    fontSize: search.type.small,
    color: colors.textMutedDark,
    textDecorationLine: 'line-through',
  },
  small: {
    paddingRight: search.touch,
    fontSize: search.type.tiny,
    color: colors.textMutedDark,
  },
  addTarget: {
    position: 'absolute',
    right: PADDING - (search.touch - search.addButton) / 2,
    bottom: PADDING - (search.touch - search.addButton) / 2,
    width: search.touch,
    height: search.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: search.addButton,
    height: search.addButton,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  added: {
    backgroundColor: colors.accentLime,
  },
}));
