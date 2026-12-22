import React, { memo } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { Icon, type IconName } from '../ui/Icon';
import { shortDate } from '../../data/dates';
import { formatPrice, unitLabel, WatchItem } from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { resolveMediaUri } from '../../services/api';
import { createThemedStyles, lists, radii, spacing, useTheme, iconSizes } from '../../theme';
import { CachedImage } from '../ui/CachedImage';

interface WatchCardProps {
  item: WatchItem;
  /** Shows a remove button in place of the bell. */
  editing: boolean;
  /** A change to this card is on its way. */
  busy: boolean;
  onOpen: (item: WatchItem) => void;
  onToggleNotify: (item: WatchItem) => void;
  onRemove: (item: WatchItem) => void;
}

const WatchCardView: React.FC<WatchCardProps> = ({ item, editing, busy, onOpen, onToggleNotify, onRemove }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { name, status, notify, baselineCents, currentCents } = item;
  const change = formatPrice(item.changeCents);
  const badge = {
    drop: { icon: 'arrow-down', label: `${change} DROP`, spoken: `Price dropped ${change}` },
    up: { icon: 'arrow-up', label: `${change} UP`, spoken: `Price up ${change}` },
    same: { icon: 'minus', label: 'NO CHANGE', spoken: 'No price change' },
    unavailable: { icon: 'clock', label: 'NO CURRENT OFFER', spoken: 'No current offer' },
  }[status] as { icon: IconName; label: string; spoken: string };
  const unit = unitLabel(item.unit);
  const footer = [item.merchantName, item.city, item.validTo ? `Until ${shortDate(item.validTo)}` : null]
    .filter(Boolean)
    .join(' · ');
  const wasPrice = status === 'drop' || status === 'up' ? formatPrice(baselineCents) : null;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.badge, status !== 'drop' && styles.badgeQuiet]}>
          <Icon name={badge.icon} size={iconSizes.inline} color={status === 'drop' ? colors.textOnLime : colors.primaryDark} />
          <Text style={[styles.badgeText, fonts.semiBold, status !== 'drop' && styles.badgeTextQuiet]}>{badge.label}</Text>
        </View>
        {busy ? (
          <View style={styles.action}>
            <ActivityIndicator size="small" color={colors.primary} accessibilityLabel="Saving" />
          </View>
        ) : editing ? (
          <TouchableOpacity
            onPress={() => onRemove(item)}
            activeOpacity={0.7}
            style={styles.action}
            accessibilityRole="button"
            accessibilityLabel={`Stop watching ${name}`}
          >
            <Icon name="trash-2" size={iconSizes.control} color={colors.error} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => onToggleNotify(item)}
            activeOpacity={0.7}
            style={styles.action}
            accessibilityRole="switch"
            accessibilityState={{ checked: notify }}
            aria-checked={notify}
            accessibilityLabel={`Price drop alerts for ${name}`}
          >
            <Icon
              name={notify ? 'bell-ring' : 'bell'}
              color={notify ? colors.primary : colors.textMutedDark}
            />
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        onPress={() => onOpen(item)}
        disabled={!item.flyerId}
        activeOpacity={0.7}
        style={styles.body}
        accessibilityRole="button"
        accessibilityLabel={[
          name,
          unit,
          badge.spoken,
          currentCents === null ? null : `Now ${formatPrice(currentCents)}`,
          `${formatPrice(baselineCents)} when added`,
          footer,
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint={item.flyerId ? 'Opens the flyer' : undefined}
      >
        <View style={styles.product}>
          <CachedImage
            source={{ uri: resolveMediaUri(item.imageUrl) }}
            style={styles.thumb}
            contentFit="contain"
          />
          <View style={styles.text}>
            <Text style={[styles.name, fonts.semiBold]} numberOfLines={2}>
              {name}
            </Text>
            {unit ? <Text style={[styles.muted, fonts.regular]}>{unit}</Text> : null}
            <View style={styles.prices}>
              {currentCents === null ? (
                <Text style={[styles.muted, fonts.regular]}>{formatPrice(baselineCents)} when added</Text>
              ) : (
                <Text style={[styles.price, fonts.regular]}>{formatPrice(currentCents)}</Text>
              )}
              {wasPrice ? (
                <Text style={[styles.was, fonts.regular, status === 'drop' && styles.struck]}>
                  {status === 'drop' ? wasPrice : `was ${wasPrice}`}
                </Text>
              ) : null}
            </View>
          </View>
        </View>
        <Text style={[styles.muted, fonts.regular]}>{footer}</Text>
      </TouchableOpacity>
    </View>
  );
};

/** One watched product: its price now against the price when it was added (Figma 8:29085). */
export const WatchCard = memo(WatchCardView);

const useStyles = createThemedStyles((colors) => ({
  card: {
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 26,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.accentLime,
  },
  badgeQuiet: {
    backgroundColor: colors.sageContainer,
  },
  badgeTextQuiet: { color: colors.primaryDark },
  badgeText: {
    fontSize: lists.type.tiny,
    color: colors.textOnLime,
  },
  // A 44pt target whose icon lines up with the card's padding.
  action: {
    width: lists.touch,
    height: lists.touch,
    marginTop: -spacing.sm,
    marginRight: -spacing.md,
    marginBottom: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  product: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  thumb: lists.watchThumb,
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: lists.type.name,
    color: colors.primaryDark,
  },
  muted: {
    fontSize: lists.type.tiny,
    color: colors.textMutedDark,
  },
  prices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: spacing.sm,
  },
  price: {
    fontSize: lists.type.watchPrice,
    color: colors.primaryDark,
  },
  was: {
    fontSize: lists.type.small,
    color: colors.textMutedDark,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
}));
