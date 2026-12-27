import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { AiProductMatch, describeOffer, formatFlyerDates, formatMoney } from '../../data/aiAssistantData';
import { CachedImage } from '../ui/CachedImage';
import { resolveMediaUri } from '../../services/api';
import { createThemedStyles, aiHome, fontFamilies, radii, spacing, useTheme, iconSizes } from '../../theme';

const { results, touchTarget } = aiHome;
/** Other stores listed before the "Compare" link expands the rest. */
const VISIBLE_ALTERNATIVES = 2;
/** Grows a short control to the 44pt minimum touch target without changing how it looks. */
const addHitSlop = {
  top: (touchTarget - results.addHeight) / 2,
  bottom: (touchTarget - results.addHeight) / 2,
};
const footerHitSlop = {
  top: (touchTarget - results.footerHeight) / 2,
  bottom: (touchTarget - results.footerHeight) / 2,
};

interface AiProductComparisonCardProps {
  match: AiProductMatch;
  /** Opens the flyer this product was found in; the product is passed so the flyer can focus it. */
  onViewFlyer: (flyerId: string, productId: string) => void;
  /** Held by the screen, so the header can count what was added. */
  isAdded: boolean;
  onToggleAdd: (match: AiProductMatch) => void;
}

export const AiProductComparisonCard: React.FC<AiProductComparisonCardProps> = ({
  match,
  onViewFlyer,
  isAdded,
  onToggleAdd,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [showAll, setShowAll] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const { product, best, alternatives } = match;
  const dates = formatFlyerDates(best);
  const title = [
    product.brand && !product.name.toLowerCase().includes(product.brand.toLowerCase()) ? product.brand : '',
    product.name,
  ]
    .filter(Boolean)
    .join(' ');
  const unit = product.unit && product.unit !== 'each' ? product.unit : null;
  const hasMore = alternatives.length > VISIBLE_ALTERNATIVES;
  const shownAlternatives = showAll ? alternatives : alternatives.slice(0, VISIBLE_ALTERNATIVES);

  return (
    <View style={styles.card}>
      <View style={styles.productRow}>
        <View style={styles.thumb}>
          {imageFailed || !product.imageUrl ? (
            <Icon name="image" size={results.type.heading} color={colors.aiTextMuted} />
          ) : (
            <CachedImage
              source={{ uri: resolveMediaUri(product.imageUrl) }}
              style={styles.thumbImage}
              contentFit="contain"
              onError={() => setImageFailed(true)}
              accessibilityIgnoresInvertColors
            />
          )}
        </View>

        <View style={styles.meta}>
          <Text style={styles.name} numberOfLines={2}>
            {title}
          </Text>
          {unit && (
            <Text style={styles.unit} numberOfLines={1}>
              {unit}
            </Text>
          )}
          <View style={styles.priceAndAdd}>
            {match.priceCents == null ? (
              <Text style={styles.noPrice}>See flyer for price</Text>
            ) : (
              <View style={styles.priceRow}>
                <Text style={styles.price}>${formatMoney(match.priceCents)}</Text>
                <Text style={styles.currency}>{match.currency}</Text>
                {match.regularPriceCents != null && (
                  <Text style={styles.regular}>${formatMoney(match.regularPriceCents)}</Text>
                )}
              </View>
            )}
            <TouchableOpacity
              onPress={() => onToggleAdd(match)}
              activeOpacity={0.8}
              hitSlop={addHitSlop}
              style={[styles.addButton, isAdded && styles.addButtonActive]}
              accessibilityRole="button"
              accessibilityLabel={isAdded ? `${title} added to list` : `Add ${title} to list`}
              accessibilityState={{ selected: isAdded }}
            >
              {isAdded ? (
                <Icon name="check" size={results.type.small} color={colors.surfaceWhite} />
              ) : (
                <Icon name="plus" size={iconSizes.small} color={colors.aiButton} />
              )}
              <Text style={[styles.addText, isAdded && styles.addTextActive]}>
                {isAdded ? 'Added' : 'Add'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.offer}>
        <Text style={styles.offerStore}>✓ {describeOffer(best)}</Text>
        <Text style={styles.offerLine} numberOfLines={1}>
          {best.flyerTitle}
          {dates ? ` · ${dates}` : ''}
        </Text>
        {match.isLowest && alternatives.length > 0 && (
          <Text style={styles.lowest}>Lowest of {match.compared} compared offers</Text>
        )}
      </View>

      {shownAlternatives.length > 0 && (
        <View style={styles.alternatives}>
          <Text style={styles.altCaption}>SAME PRODUCT · OTHER FLYERS</Text>
          {shownAlternatives.map((alt) => (
            <View key={alt.flyerId} style={styles.altRow}>
              <Text style={styles.altStore} numberOfLines={1}>
                {describeOffer(alt)}
              </Text>
              <Text style={styles.altPrice}>
                {alt.priceCents == null ? 'See flyer' : `$${formatMoney(alt.priceCents)} ${match.currency}`}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.divider} />

      <View style={styles.footer}>
        <TouchableOpacity
          onPress={() => onViewFlyer(best.flyerId, product.id)}
          activeOpacity={0.7}
          hitSlop={footerHitSlop}
          style={styles.viewFlyer}
          accessibilityRole="link"
          accessibilityLabel={`View ${best.merchantName} flyer`}
        >
          <Icon name="newspaper" size={iconSizes.small} color={colors.aiButton} />
          <Text style={styles.footerText}>View source flyer</Text>
        </TouchableOpacity>
        {hasMore && (
          <TouchableOpacity
            onPress={() => setShowAll((v) => !v)}
            activeOpacity={0.7}
            hitSlop={footerHitSlop}
            style={styles.compare}
            accessibilityRole="button"
            accessibilityState={{ expanded: showAll }}
            accessibilityLabel={showAll ? 'Show fewer stores' : `Compare ${match.compared} stores`}
          >
            <Text style={styles.footerText}>{showAll ? 'Show less' : `Compare ${match.compared} →`}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: results.gap,
    paddingHorizontal: results.cardPadding,
    paddingVertical: results.edge,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: {
    width: results.thumbWidth,
    height: results.thumbHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: results.thumbRadius,
    backgroundColor: colors.aiThumbBg,
  },
  thumbImage: { width: '90%', height: '90%' },
  meta: { flex: 1, minWidth: 1, gap: spacing.xs },
  name: {
    fontFamily: fontFamilies.interBold,
    fontSize: results.type.title,
    lineHeight: 18,
    color: colors.aiInk,
  },
  unit: { fontFamily: fontFamilies.interRegular, fontSize: results.type.small, color: colors.aiTextMuted },
  priceAndAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  priceRow: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  price: { fontFamily: fontFamilies.interBold, fontSize: results.type.price, color: colors.aiInk },
  currency: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.micro,
    color: colors.aiTextMuted,
  },
  regular: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    color: colors.aiTextMuted,
    textDecorationLine: 'line-through',
  },
  noPrice: {
    flexShrink: 1,
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.small,
    color: colors.aiTextMuted,
  },
  addButton: {
    height: results.addHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: results.addRadius,
    backgroundColor: colors.aiAddPill,
  },
  addButtonActive: { backgroundColor: colors.aiButton },
  addText: { fontFamily: fontFamilies.interBold, fontSize: results.type.small, color: colors.aiInk },
  addTextActive: { color: colors.surfaceWhite },
  offer: {
    gap: spacing.xs,
    padding: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: colors.aiOfferBg,
  },
  offerStore: { fontFamily: fontFamilies.interBold, fontSize: results.type.small, color: colors.aiButton },
  offerLine: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.eyebrow,
    color: colors.aiTextMuted,
  },
  lowest: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.eyebrow, color: colors.aiButton },
  alternatives: { gap: spacing.sm },
  altCaption: { fontFamily: fontFamilies.interBold, fontSize: results.type.micro, color: colors.aiTextMuted },
  altRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  altStore: {
    flex: 1,
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    color: colors.aiInk,
  },
  altPrice: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.small, color: colors.aiInk },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.aiRule },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  viewFlyer: {
    minHeight: results.footerHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  compare: { minHeight: results.footerHeight, justifyContent: 'center' },
  footerText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.small,
    color: colors.aiButton,
  },
}));
