import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useWatchlist } from '../../context/WatchlistContext';
import type { WatchItem } from '../../data/listData';
import { useInterFonts } from '../../hooks/useInterFonts';
import { confirmAction } from '../../services/feedback';
import { enablePriceAlerts } from '../../services/push';
import { createThemedStyles, lists, radii, spacing, useTheme } from '../../theme';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { ListNotice } from './ListNotice';
import { WatchCard } from './WatchCard';
import { Icon } from '../ui/Icon';

interface WatchListProps {
  header: React.ReactElement;
  bottomSpace: number;
  editing: boolean;
  onSignIn: () => void;
  onOpenProduct: (flyerId: string, productId: string) => void;
  onFindProduct: () => void;
}

function summary(items: readonly WatchItem[]): string {
  const drops = items.filter((item) => item.status === 'drop').length;
  if (drops === 0) return "No price drops yet. We'll keep looking.";
  return `${drops} price ${drops === 1 ? 'drop' : 'drops'}. Your patience paid off.`;
}

export const WatchList: React.FC<WatchListProps> = ({
  header,
  bottomSpace,
  editing,
  onSignIn,
  onOpenProduct,
  onFindProduct,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const { items, status, stale, signedIn, refresh, unwatch, setNotify } = useWatchlist();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());

  /** One change per card at a time; the card shows that it is on its way. */
  const run = useCallback(async (id: string, work: () => Promise<unknown>) => {
    setBusy((ids) => new Set(ids).add(id));
    try {
      await work();
    } finally {
      setBusy((ids) => new Set([...ids].filter((other) => other !== id)));
    }
  }, []);

  const open = useCallback(
    (item: WatchItem) => item.flyerId && onOpenProduct(item.flyerId, item.productId),
    [onOpenProduct],
  );
  const toggleNotify = useCallback(
    (item: WatchItem) =>
      void run(item.id, async () => {
        // Alerts go to an account; watching itself does not need one.
        if (!signedIn) {
          const agreed = await confirmAction(
            'Get price drop alerts',
            'Sign in and we can tell you when a price drops. Your watch list moves to your account.',
            'Sign in',
            'default',
          );
          if (agreed) onSignIn();
          return;
        }
        // The bell only turns on once this phone can really be notified.
        if (!item.notify && !(await enablePriceAlerts())) return;
        await setNotify(item.id, !item.notify);
      }),
    [run, setNotify, signedIn, onSignIn],
  );
  const remove = useCallback((item: WatchItem) => void run(item.id, () => unwatch(item.id)), [run, unwatch]);

  const placeholder = status === 'loading' ? (
    <ActivityIndicator size="large" color={colors.primary} style={styles.loading} accessibilityLabel="Loading your watch list" />
  ) : status === 'error' ? (
    <View style={styles.gap}>
      <CalloutCard
        iconName="wifi-off"
        title="Couldn't load your watch list"
        subtitle="Check your connection and try again."
      />
      <Button label="Try again" variant="secondary" onPress={() => void refresh()} />
    </View>
  ) : (
    <CalloutCard
      iconName="heart"
      title="You're not watching anything yet"
      subtitle="Open a product on a flyer and tap the heart to follow its price."
    />
  );

  return (
    <FlatList
      data={items}
      extraData={[busy, editing]}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
      ListHeaderComponent={
        <>
          {header}
          {items.length > 0 ? (
            <View style={styles.banner}>
              <Icon name="bell" />
              <Text style={[styles.bannerText, fonts.regular]}>{summary(items)}</Text>
            </View>
          ) : null}
        </>
      }
      ListEmptyComponent={placeholder}
      ItemSeparatorComponent={Separator}
      renderItem={({ item }) => (
        <WatchCard
          item={item}
          editing={editing}
          busy={busy.has(item.id)}
          onOpen={open}
          onToggleNotify={toggleNotify}
          onRemove={remove}
        />
      )}
      ListFooterComponent={
        status === 'ready' ? (
          <View style={styles.footer}>
            <Button
              label={items.length > 0 ? 'Watch another product' : 'Find a product to watch'}
              iconName="plus"
              variant="secondary"
              onPress={onFindProduct}
            />
            {stale ? (
              <ListNotice icon="wifi-off">{"Couldn't refresh. Prices may be out of date."}</ListNotice>
            ) : null}
            <ListNotice>
              Prices in CAD, compared with the day you added each product, at the same store chain. Check in store.
            </ListNotice>
            {!signedIn && items.length > 0 ? (
              <TouchableOpacity onPress={onSignIn} activeOpacity={0.7} style={styles.signIn} accessibilityRole="button">
                <Text style={[styles.signInText, fonts.semiBold]}>
                  This list is only on this device. Sign in to keep it and get price drop alerts.
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : undefined
      }
    />
  );
};

const Separator = () => {
                    const styles = useStyles();
                    return <View style={styles.separator} />;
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
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    marginBottom: lists.cardGap,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.sageContainer,
  },
  bannerText: {
    flex: 1,
    fontSize: lists.type.body,
    color: colors.primaryDark,
  },
  separator: {
    height: lists.cardGap,
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing.md,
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
