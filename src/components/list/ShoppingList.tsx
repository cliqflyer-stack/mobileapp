import React, { useCallback, useMemo } from 'react';
import { Icon } from '../ui/Icon';
import { ActivityIndicator, SectionList, Text, TouchableOpacity, View } from 'react-native';
import { useShoppingList } from '../../context/ShoppingListContext';
import {
  formatPrice,
  groupByStore,
  ListItem,
  ListTarget,
  listTotal,
  MY_LIST_KEY,
  StoreGroup,
} from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { createThemedStyles, lists, radii, spacing, useTheme, iconSizes } from '../../theme';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { ListNotice } from './ListNotice';
import { ShoppingItemCard } from './ShoppingItemCard';

interface ShoppingListProps {
  header: React.ReactElement;
  bottomSpace: number;
  signedIn: boolean;
  onSignIn: () => void;
  onOpenProduct: (flyerId: string, productId: string) => void;
  /** Opens the field for typing an item into this group. */
  onAddItem: (target: ListTarget) => void;
  /** Opens the store's current flyers, to circle more there. */
  onOpenStore: (merchantId: string, name: string) => void;
  onBrowse: () => void;
}

export const ShoppingList: React.FC<ShoppingListProps> = ({
  header,
  bottomSpace,
  signedIn,
  onSignIn,
  onOpenProduct,
  onAddItem,
  onOpenStore,
  onBrowse,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { items, status, stale, refresh, remove, setQuantity, setCompleted } = useShoppingList();
  // While loading, or when that failed, only the message shows.
  const ready = status === 'ready' || items.length > 0;
  const sections = useMemo(() => (ready ? groupByStore(items) : []), [ready, items]);
  const hasProducts = items.some((item) => item.source !== 'custom');
  const { totalCents, left } = listTotal(items);

  const open = useCallback(
    (item: ListItem) => item.flyerId && onOpenProduct(item.flyerId, item.productId),
    [onOpenProduct],
  );
  const toggleDone = useCallback((item: ListItem) => setCompleted(item.productId, !item.completed), [setCompleted]);
  const changeQuantity = useCallback(
    (item: ListItem, quantity: number) => setQuantity(item.productId, quantity),
    [setQuantity],
  );
  const removeItem = useCallback((item: ListItem) => remove(item.productId), [remove]);

  const placeholder =
    status === 'loading' ? (
      <ActivityIndicator size="large" color={colors.primary} style={styles.loading} accessibilityLabel="Loading your list" />
    ) : status === 'error' ? (
      <View style={styles.gap}>
        <CalloutCard
          iconName="wifi-off"
          title="Couldn't load your list"
          subtitle="Check your connection and try again."
        />
        <Button label="Try again" variant="secondary" onPress={() => void refresh()} />
      </View>
    ) : (
      <View style={styles.gap}>
        <CalloutCard
          iconName="list-checks"
          title="Your list is empty"
          subtitle="Tap Add Item to type one, or open a flyer and tap a product to circle it."
        />
        <Button label="Browse flyers" onPress={onBrowse} />
      </View>
    );

  const footer =
    items.length === 0 ? null : (
      <View style={styles.footer}>
        {hasProducts ? (
          <View
            style={styles.total}
            accessible
            accessibilityLabel={`Estimated total ${formatPrice(totalCents)} Canadian dollars, before tax and deposits`}
          >
            <View style={styles.totalText}>
              <Text style={[styles.totalTitle, fonts.bold]}>Estimated total</Text>
              <Text style={[styles.totalNote, fonts.regular]}>CAD · Before tax & deposits</Text>
            </View>
            <Text style={[styles.totalAmount, fonts.extraBold]} numberOfLines={1} adjustsFontSizeToFit>
              {formatPrice(totalCents)}
            </Text>
          </View>
        ) : null}
        {left > 0 ? (
          <ListNotice>
            {`${left} ${left === 1 ? 'item is' : 'items are'} not in the total: no price on the flyer, or no current offer.`}
          </ListNotice>
        ) : null}
        {hasProducts ? <ListNotice>Prices come from the flyers and can change. Check in store.</ListNotice> : null}
        {stale ? (
          <ListNotice icon="wifi-off">{"Couldn't refresh. Offers may be out of date."}</ListNotice>
        ) : null}
        {signedIn ? null : (
          <TouchableOpacity
            onPress={onSignIn}
            activeOpacity={0.7}
            style={styles.signIn}
            accessibilityRole="button"
          >
            <Text style={[styles.signInText, fonts.semiBold]}>
              This list is only on this device. Sign in to keep it.
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );

  return (
    <SectionList<ListItem, StoreGroup>
      sections={sections}
      keyExtractor={(item) => item.productId}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      ListHeaderComponent={header}
      ListEmptyComponent={placeholder}
      ListFooterComponent={footer ?? (ready ? placeholder : undefined)}
      renderSectionHeader={({ section }) => (
        <View style={styles.sectionHeader}>
          {section.merchantId ? (
            <TouchableOpacity
              onPress={() => onOpenStore(section.merchantId!, section.merchantName)}
              activeOpacity={0.7}
              style={styles.store}
              accessibilityRole="button"
              accessibilityLabel={`${section.merchantName}, see flyers`}
            >
              <Text style={[styles.sectionTitle, fonts.semiBold]} numberOfLines={1}>
                {section.merchantName}
              </Text>
              <Icon name="chevron-right" size={iconSizes.control} color={colors.textMutedDark} />
            </TouchableOpacity>
          ) : (
            <Text style={[styles.sectionTitle, styles.grow, fonts.semiBold]} accessibilityRole="header" numberOfLines={1}>
              {section.merchantName}
            </Text>
          )}
          {section.merchantId || section.key === MY_LIST_KEY ? (
            <TouchableOpacity
              onPress={() => onAddItem({ merchantId: section.merchantId, merchantName: section.merchantName })}
              activeOpacity={0.7}
              style={styles.addItem}
              accessibilityRole="button"
              accessibilityLabel={`Add item to ${section.merchantName}`}
            >
              <Text style={[styles.addItemText, fonts.semiBold]}>Add Item</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      renderItem={({ item, index, section }) => (
        <View style={index < section.data.length - 1 && styles.between}>
          <ShoppingItemCard
            item={item}
            onOpen={open}
            onToggleDone={toggleDone}
            onQuantity={changeQuantity}
            onRemove={removeItem}
          />
        </View>
      )}
    />
  );
};

const useStyles = createThemedStyles((colors) => ({
  content: {
    flexGrow: 1,
    paddingHorizontal: lists.gutter,
  },
  loading: {
    marginTop: spacing['5xl'],
  },
  gap: {
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.md,
    minHeight: lists.touch,
  },
  store: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: lists.touch,
  },
  grow: {
    flex: 1,
  },
  sectionTitle: {
    flexShrink: 1,
    fontSize: lists.type.section,
    color: colors.primaryDark,
  },
  addItem: {
    minHeight: lists.touch,
    justifyContent: 'center',
  },
  addItemText: {
    fontSize: lists.type.name,
    color: colors.primary,
  },
  between: {
    marginBottom: lists.cardGap,
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing['2xl'],
  },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.accentLime,
  },
  totalText: {
    flexShrink: 1,
    gap: 2,
  },
  totalTitle: {
    fontSize: lists.type.name,
    color: colors.textOnLime,
  },
  totalNote: {
    fontSize: lists.type.tiny,
    color: colors.textOnLime,
  },
  totalAmount: {
    flexShrink: 0,
    maxWidth: '60%',
    fontSize: lists.type.total,
    color: colors.textOnLime,
  },
  signIn: {
    minHeight: lists.touch,
    justifyContent: 'center',
  },
  signInText: {
    fontSize: lists.type.small,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
}));
