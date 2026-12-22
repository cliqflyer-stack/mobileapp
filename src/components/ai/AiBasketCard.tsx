import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AiBasket, formatMoney } from '../../data/aiAssistantData';
import { createThemedStyles, aiHome, fontFamilies, radii, spacing, iconSizes, useTheme } from '../../theme';
import { Icon } from '../ui/Icon';

const { results, touchTarget } = aiHome;

interface AiBasketCardProps {
  basket: AiBasket;
  onAddAllToList: () => void;
  onSaveToHistory?: () => void;
}

/** The best price of every found item, added up (Figma "Your basket, sorted."). */
export const AiBasketCard: React.FC<AiBasketCardProps> = ({ basket, onAddAllToList, onSaveToHistory }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const total = formatMoney(basket.totalCents);
  const single = basket.itemCount === 1;
  const addLabel = single ? 'Add 1 to shopping list' : `Add all ${basket.itemCount} to shopping list`;
  const saveLabel = single ? 'Save 1 pick to history' : `Save ${basket.itemCount} picks to history`;
  const [dollars, cents] = total.split('.');
  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            Your basket, sorted.
          </Text>
          <Icon name="shopping-basket" size={iconSizes.action} color={colors.aiButton} />
        </View>

        <View style={styles.items}>
          {basket.items.map((item) => (
            <View key={item.itemId} style={styles.itemRow}>
              <Text style={styles.itemName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.itemPrice}>${formatMoney(item.priceCents)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.divider} />

        <View style={styles.totalRow}>
          <View style={styles.totalMeta}>
            <Text style={styles.count}>
              {basket.itemCount} {basket.itemCount === 1 ? 'item' : 'items'} · {basket.storesCount}{' '}
              {basket.storesCount === 1 ? 'store' : 'stores'}
            </Text>
            <Text style={styles.package}>1 package of each</Text>
          </View>
          <View
            style={styles.totalPrice}
            accessible
            accessibilityLabel={`Estimated total ${dollars} dollars ${cents} cents ${basket.currency}`}
          >
            <Text style={styles.total}>${total}</Text>
            <Text style={styles.currency}>{basket.currency}</Text>
          </View>
        </View>

        <Text style={styles.note}>
          Item subtotal from current flyers. Taxes, deposits and any fees are extra; travel costs are not
          included.
        </Text>
      </View>

      <TouchableOpacity
        style={styles.primary}
        onPress={onAddAllToList}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={addLabel}
      >
        <Icon name="list-plus" color={colors.surfaceWhite} />
        <Text style={styles.primaryText}>{addLabel}</Text>
      </TouchableOpacity>

      {onSaveToHistory && (
        <TouchableOpacity
          style={styles.secondary}
          onPress={onSaveToHistory}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={saveLabel}
        >
          <Icon name="history" size={iconSizes.header} color={colors.aiButton} />
          <Text style={styles.secondaryText}>{saveLabel}</Text>
        </TouchableOpacity>
      )}

      <Text style={styles.helper}>
        Keep these finds in History to add them again later. Saved prices aren’t a live quote.
      </Text>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  wrap: { gap: results.gap },
  card: {
    gap: results.gap,
    padding: results.cardPadding,
    borderRadius: results.cardRadius,
    backgroundColor: colors.surfaceWhite,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fontFamilies.interBold, fontSize: results.type.heading, color: colors.aiInk },
  items: { gap: 9 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  itemName: {
    flex: 1,
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    color: colors.aiInk,
  },
  itemPrice: { fontFamily: fontFamilies.interSemiBold, fontSize: results.type.small, color: colors.aiInk },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.aiBasketRule },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  totalMeta: { gap: spacing.xs },
  count: { fontFamily: fontFamilies.interSemiBold, fontSize: 13, color: colors.aiInk },
  package: { fontFamily: fontFamilies.interRegular, fontSize: results.type.eyebrow, color: colors.aiInk },
  totalPrice: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  total: { fontFamily: fontFamilies.interExtraBold, fontSize: results.type.total, color: colors.aiInk },
  currency: { fontFamily: fontFamilies.interBold, fontSize: results.type.micro, color: colors.aiInk },
  note: {
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.eyebrow,
    lineHeight: 15,
    color: colors.aiInk,
  },
  primary: {
    minHeight: Math.max(results.buttonHeight, touchTarget),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.aiBorder,
    backgroundColor: colors.aiButton,
  },
  primaryText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.body,
    color: colors.surfaceWhite,
  },
  secondary: {
    minHeight: Math.max(results.buttonHeight, touchTarget),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.aiBorder,
    backgroundColor: colors.surfaceWhite,
  },
  secondaryText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: results.type.body,
    color: colors.aiButton,
  },
  helper: {
    textAlign: 'center',
    fontFamily: fontFamilies.interRegular,
    fontSize: results.type.small,
    lineHeight: 17,
    color: colors.aiTextMuted,
  },
}));
