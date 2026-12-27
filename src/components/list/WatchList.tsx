import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { useWatchlist } from '../../context/WatchlistContext';
import { useWatchWords } from '../../context/WatchWordsContext';
import type { DealFilters, DealOffer } from '../../data/dealData';
import type { WatchItem } from '../../data/listData';
import { filtersFor, WatchWord } from '../../data/watchWords';
import { useInterFonts } from '../../hooks/useInterFonts';
import { useWordDeals } from '../../hooks/useWordDeals';
import { confirmAction } from '../../services/feedback';
import { enablePriceAlerts } from '../../services/push';
import { createThemedStyles, lists, radii, spacing, useTheme } from '../../theme';
import { SectionHeader } from '../search/SectionHeader';
import { Button } from '../ui/Button';
import { CalloutCard } from '../ui/CalloutCard';
import { ListNotice } from './ListNotice';
import { WatchCard } from './WatchCard';
import { WatchWordRow } from './WatchWordRow';
import { WatchWordSheet } from './WatchWordSheet';
import { Icon } from '../ui/Icon';

interface WatchListProps {
  header: React.ReactElement;
  bottomSpace: number;
  editing: boolean;
  cityId?: string;
  onSignIn: () => void;
  onOpenProduct: (flyerId: string, productId: string) => void;
  onOpenDeal: (productId: string, flyerId: string, offer: DealOffer) => void;
  onSeeDeals: (word: string, filters: DealFilters) => void;
  onEditFavorites: () => void;
  onFindProduct: () => void;
}

type Row =
  | { kind: 'word'; id: string; word: WatchWord }
  | { kind: 'add' | 'products'; id: string }
  | { kind: 'product'; id: string; item: WatchItem };

function summary(items: readonly WatchItem[]): string {
  const drops = items.filter((item) => item.status === 'drop').length;
  if (drops === 0) return "No price drops yet. We'll keep looking.";
  return `${drops} price ${drops === 1 ? 'drop' : 'drops'}. Your patience paid off.`;
}

/** The watched words with today's deals, then the products whose price is followed. */
export const WatchList: React.FC<WatchListProps> = ({
  header,
  bottomSpace,
  editing,
  cityId,
  onSignIn,
  onOpenProduct,
  onOpenDeal,
  onSeeDeals,
  onEditFavorites,
  onFindProduct,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const products = useWatchlist();
  const { items, signedIn, unwatch, setNotify } = products;
  const watched = useWatchWords();
  const { words, save, remove: removeWord } = watched;
  const { dealsFor, failed, refresh: refreshDeals, favoriteIds } = useWordDeals(words, cityId);
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  /** The word being changed, `null` for a new one; undefined while the sheet is closed. */
  const [edited, setEdited] = useState<WatchWord | null | undefined>(undefined);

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
  const removeWatchedWord = useCallback(
    (word: WatchWord) => void run(word.id, () => removeWord(word.id)),
    [run, removeWord],
  );

  // These come from the app anew each time it draws; the rows only need the latest.
  const latest = useRef({ onOpenDeal, onSeeDeals, onEditFavorites, favoriteIds });
  useEffect(() => {
    latest.current = { onOpenDeal, onSeeDeals, onEditFavorites, favoriteIds };
  });
  const openDeal = useCallback(
    (offer: DealOffer) => latest.current.onOpenDeal(offer.productId, offer.flyerId, offer),
    [],
  );
  const seeAll = useCallback(
    (word: WatchWord) => latest.current.onSeeDeals(word.word, filtersFor(word, latest.current.favoriteIds)),
    [],
  );
  const addFavorites = useCallback(() => latest.current.onEditFavorites(), []);
  const addWord = () => setEdited(null);

  const loading = products.status === 'loading' || watched.status === 'loading';
  const broken = products.status === 'error' || watched.status === 'error';
  const nothing = words.length === 0 && items.length === 0;
  const retry = () => {
    if (products.status === 'error' || products.stale) void products.refresh();
    if (watched.status === 'error' || watched.stale) void watched.refresh();
    if (failed) refreshDeals();
  };

  const rows: Row[] =
    nothing && (loading || broken)
      ? []
      : [
          ...words.map((word): Row => ({ kind: 'word', id: word.id, word })),
          ...(watched.status === 'ready' ? [{ kind: 'add', id: 'add' } as const] : []),
          ...(items.length > 0 ? [{ kind: 'products', id: 'products' } as const] : []),
          ...items.map((item): Row => ({ kind: 'product', id: item.id, item })),
        ];

  const renderRow = (row: Row) => {
    switch (row.kind) {
      case 'word':
        return (
          <WatchWordRow
            word={row.word}
            deals={dealsFor(row.id)}
            failed={failed}
            editing={editing}
            busy={busy.has(row.id)}
            needsFavorites={row.word.favoritesOnly && favoriteIds.length === 0}
            onEdit={setEdited}
            onRemove={removeWatchedWord}
            onOpenDeal={openDeal}
            onSeeAll={seeAll}
            onAddFavorites={addFavorites}
          />
        );
      case 'add':
        return (
          <Button
            label={words.length > 0 ? 'Watch another word' : 'Watch a word'}
            iconName="plus"
            variant={nothing ? 'primary' : 'secondary'}
            onPress={addWord}
          />
        );
      case 'products':
        return (
          <View>
            <SectionHeader title="Products" />
            <View style={styles.banner}>
              <Icon name="bell" />
              <Text style={[styles.bannerText, fonts.regular]}>{summary(items)}</Text>
            </View>
          </View>
        );
      case 'product':
        return (
          <WatchCard
            item={row.item}
            editing={editing}
            busy={busy.has(row.id)}
            onOpen={open}
            onToggleNotify={toggleNotify}
            onRemove={remove}
          />
        );
    }
  };

  const problem = broken ? (
    <View style={styles.gap}>
      <CalloutCard
        iconName="wifi-off"
        title={nothing ? "Couldn't load your watch list" : "Couldn't load all of your watch list"}
        subtitle="Check your connection and try again."
      />
      <Button label="Try again" variant="secondary" onPress={retry} />
    </View>
  ) : null;

  return (
    <>
      <FlatList
        data={rows}
        extraData={[busy, editing, dealsFor, failed]}
        keyExtractor={(row) => `${row.kind}:${row.id}`}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        ListHeaderComponent={
          <>
            {header}
            {problem ? <View style={styles.problem}>{problem}</View> : null}
            {nothing && !loading && !broken ? (
              <CalloutCard
                iconName="heart"
                title="You're not watching anything yet"
                subtitle="Watch a word, such as milk, to see every deal for it. Or tap the heart on a product to follow its price."
              />
            ) : null}
          </>
        }
        ListEmptyComponent={
          loading && !broken ? (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={styles.loading}
              accessibilityLabel="Loading your watch list"
            />
          ) : undefined
        }
        ItemSeparatorComponent={Separator}
        renderItem={({ item: row }) => renderRow(row)}
        ListFooterComponent={
          rows.length > 0 ? (
            <View style={styles.footer}>
              {products.status === 'ready' ? (
                <Button
                  label={items.length > 0 ? 'Watch another product' : 'Find a product to watch'}
                  iconName="plus"
                  variant="secondary"
                  onPress={onFindProduct}
                />
              ) : null}
              {!broken && (products.stale || watched.stale || failed) ? (
                <>
                  <ListNotice icon="wifi-off">{"Couldn't refresh. Prices may be out of date."}</ListNotice>
                  <Button label="Try again" variant="secondary" onPress={retry} />
                </>
              ) : null}
              <ListNotice>
                {items.length > 0
                  ? 'Prices in CAD. Products are compared with the day you added them, at the same store chain. Check in store.'
                  : 'Prices in CAD and can change. Check in store before you buy.'}
              </ListNotice>
              {!signedIn && !nothing ? (
                <TouchableOpacity onPress={onSignIn} activeOpacity={0.7} style={styles.signIn} accessibilityRole="button">
                  <Text style={[styles.signInText, fonts.semiBold]}>
                    This list is only on this device. Sign in to keep it and get price drop alerts for products.
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : undefined
        }
      />
      {edited === undefined ? null : (
        <WatchWordSheet
          key={edited?.id ?? 'new'}
          word={edited}
          onSave={save}
          onRemove={(word) => removeWord(word.id)}
          onClose={() => setEdited(undefined)}
          onAddFavorites={onEditFavorites}
        />
      )}
    </>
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
  problem: {
    marginBottom: lists.cardGap,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    marginTop: spacing.sm,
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
