import React, { memo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Icon } from '../ui/Icon';
import { formatPrice, ListItem, MAX_QUANTITY, unitLabel } from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { resolveMediaUri } from '../../services/api';
import { createThemedStyles, lists, radii, spacing, useTheme, iconSizes } from '../../theme';
import { CachedImage } from '../ui/CachedImage';

interface ShoppingItemCardProps {
  item: ListItem;
  onOpen: (item: ListItem) => void;
  onToggleDone: (item: ListItem) => void;
  onQuantity: (item: ListItem, quantity: number) => void;
  onRemove: (item: ListItem) => void;
}

const OFFER_NOTE = { current: null, upcoming: 'Offer starts soon', ended: 'Offer ended' } as const;

const ShoppingItemCardView: React.FC<ShoppingItemCardProps> = ({
  item,
  onOpen,
  onToggleDone,
  onQuantity,
  onRemove,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { name, quantity, completed, priceCents, currency } = item;
  const unit = unitLabel(item.unit);
  const note = OFFER_NOTE[item.offerStatus];
  const details = [item.brand && !name.toLowerCase().includes(item.brand.toLowerCase()) ? item.brand : '', unit]
    .filter(Boolean)
    .join(' · ');
  const lineTotal = priceCents === null ? null : formatPrice(priceCents * quantity);
  const last = quantity === 1;

  const checkbox = (
    <TouchableOpacity
      onPress={() => onToggleDone(item)}
      activeOpacity={0.7}
      style={styles.checkTarget}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: completed }}
      aria-checked={completed}
      accessibilityLabel={`${name}, done`}
    >
      <View style={[styles.checkbox, completed && styles.checkboxDone]}>
        {completed ? <Icon name="check" size={iconSizes.compact} color={colors.textInverse} /> : null}
      </View>
    </TouchableOpacity>
  );

  const stepper = (
    <View style={styles.stepper}>
      <TouchableOpacity
        onPress={() => (last ? onRemove(item) : onQuantity(item, quantity - 1))}
        activeOpacity={0.6}
        style={styles.step}
        hitSlop={STEP_SLOP}
        accessibilityRole="button"
        accessibilityLabel={last ? `Remove ${name} from the list` : `One less ${name}`}
      >
        <Icon name={last ? 'trash-2' : 'minus'} size={iconSizes.compact} color={colors.primaryDark} />
      </TouchableOpacity>
      <Text style={[styles.quantity, fonts.bold]} accessibilityLabel={`Quantity ${quantity}`}>
        {quantity}
      </Text>
      <TouchableOpacity
        onPress={() => onQuantity(item, quantity + 1)}
        disabled={quantity >= MAX_QUANTITY}
        activeOpacity={0.6}
        style={[styles.step, quantity >= MAX_QUANTITY && styles.faded]}
        hitSlop={STEP_SLOP}
        accessibilityRole="button"
        accessibilityLabel={`One more ${name}`}
      >
        <Icon name="plus" size={iconSizes.compact} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );

  // Typed in by the shopper: there is no picture, price or flyer to show.
  if (item.source === 'custom') {
    return (
      <View style={[styles.card, styles.customCard]}>
        {checkbox}
        <Text style={[styles.name, styles.customName, fonts.semiBold, completed && styles.struck, completed && styles.faded]}>
          {name}
        </Text>
        {stepper}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {item.city ? <Text style={[styles.muted, fonts.regular]}>{item.city}</Text> : null}

      <View style={styles.main}>
        {checkbox}

        <TouchableOpacity
          onPress={() => onOpen(item)}
          disabled={!item.flyerId}
          activeOpacity={0.7}
          style={[styles.product, completed && styles.faded]}
          accessibilityRole="button"
          accessibilityLabel={[name, details, lineTotal ?? 'See price in store', note].filter(Boolean).join(', ')}
          accessibilityHint={item.flyerId ? 'Opens the flyer' : undefined}
        >
          <CachedImage source={{ uri: resolveMediaUri(item.imageUrl) }} style={styles.thumb} contentFit="contain" />
          <View style={styles.text}>
            <Text style={[styles.name, fonts.semiBold, completed && styles.struck]} numberOfLines={2}>
              {name}
            </Text>
            {details ? (
              <Text style={[styles.muted, fonts.regular]} numberOfLines={1}>
                {details}
              </Text>
            ) : null}
            {note ? (
              <Text style={[styles.note, fonts.semiBold]}>{note}</Text>
            ) : item.source === 'ai' ? (
              <Text style={[styles.source, fonts.regular]}>Added from SwippeAI</Text>
            ) : null}
          </View>
          <Text style={[lineTotal ? styles.price : styles.muted, fonts.regular]}>{lineTotal ?? 'See in store'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.each, fonts.regular]} numberOfLines={1}>
          {priceCents === null ? 'No price on the flyer' : `${formatPrice(priceCents)} each ${currency}`}
        </Text>
        {stepper}
      </View>
    </View>
  );
};

/** One product on the shopping list (Figma 8:28998). */
export const ShoppingItemCard = memo(ShoppingItemCardView);

/** Grows the 32pt buttons to 44pt, upwards and downwards and away from the number. */
const STEP_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const useStyles = createThemedStyles((colors) => ({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  customCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    paddingVertical: spacing.md,
  },
  customName: {
    flex: 1,
    marginRight: spacing.md,
  },
  main: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // The box lines up with the text above it; the touch area reaches past it.
  checkTarget: {
    width: lists.touch,
    height: lists.touch,
    marginLeft: -(lists.touch - lists.checkbox) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: lists.checkbox,
    height: lists.checkbox,
    borderRadius: radii.xs,
    borderWidth: 1.5,
    borderColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  product: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: lists.touch,
  },
  faded: {
    opacity: 0.5,
  },
  thumb: lists.thumb,
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  muted: {
    fontSize: lists.type.tiny,
    color: colors.textMutedDark,
  },
  source: {
    fontSize: lists.type.tiny,
    color: colors.primary,
  },
  note: {
    fontSize: lists.type.tiny,
    color: colors.error,
  },
  price: {
    fontSize: lists.type.price,
    color: colors.primary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  each: {
    flexShrink: 1,
    fontSize: lists.type.small,
    color: colors.textMutedDark,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minWidth: lists.stepper.width,
    height: lists.stepper.height,
    borderRadius: radii.md,
    backgroundColor: colors.sageContainer,
  },
  step: {
    width: lists.stepper.height,
    height: lists.stepper.height,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantity: {
    fontSize: lists.type.body,
    color: colors.primaryDark,
  },
}));
