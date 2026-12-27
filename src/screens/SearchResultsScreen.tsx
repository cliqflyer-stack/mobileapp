import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedStatusBar } from '../components/ui/ThemedStatusBar';
import { HeaderButton } from '../components/ui/AppHeader';
import { Icon } from '../components/ui/Icon';
import { FilterSheet, SortSheet } from '../components/search/DealFilterSheets';
import { OfferCard } from '../components/search/OfferCard';
import { Button } from '../components/ui/Button';
import { CalloutCard } from '../components/ui/CalloutCard';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { useShoppingList } from '../context/ShoppingListContext';
import {
  DealFilters,
  DealOffer,
  DealPage,
  offerAsListItem,
  offerKey,
  sortLabel,
} from '../data/dealData';
import { rangeLabel } from '../data/watchWords';
import { useDealSearch } from '../hooks/useDealSearch';
import { useInterFonts } from '../hooks/useInterFonts';
import { useNearestStore } from '../hooks/useNearestStore';
import { createThemedStyles, radii, search as sizes, shadows, spacing, useTheme, iconSizes } from '../theme';

/** The results as they were when a deal was opened from them. Memory only, never stored. */
export interface ResultsSession {
  filters: DealFilters;
  page: DealPage;
  scrollY: number;
}

interface SearchResultsScreenProps {
  query: string;
  cityId?: string;
  /** What to start with; a watched word brings its own settings. */
  startFilters: DealFilters;
  /** Read once when the screen comes back. */
  loadSession: () => ResultsSession | null;
  saveSession: (session: ResultsSession) => void;
  onBack: () => void;
  /** Back to the search page, with the words still in the field or without them. */
  onEditQuery: (query: string) => void;
  onOpenDeal: (productId: string, flyerId: string, offer: DealOffer) => void;
  onOpenFlyer: (flyerId: string, productId: string) => void;
}

/** "Deals for Pepsi" (Figma 370:4). */
export const SearchResultsScreen: React.FC<SearchResultsScreenProps> = ({
  query,
  cityId,
  startFilters,
  loadSession,
  saveSession,
  onBack,
  onEditQuery,
  onOpenDeal,
  onOpenFlyer,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const bottomSpace = useTabBarClearance() + spacing['2xl'];
  const list = useShoppingList();
  const nearestStore = useNearestStore(cityId);
  const [resumed] = useState(loadSession);
  const [filters, setFilters] = useState<DealFilters>(resumed?.filters ?? startFilters);
  const [sheet, setSheet] = useState<'filter' | 'sort' | null>(null);
  const { page, loading, error, retry, loadMore, loadingMore, moreFailed } = useDealSearch(
    query,
    cityId,
    filters,
    resumed?.page ?? null,
  );

  const listRef = useRef<FlatList<DealOffer>>(null);
  const scrollY = useRef(resumed?.scrollY ?? 0);
  /** Where a resumed list still has to be moved to, once it is tall enough. */
  const pendingScroll = useRef(resumed?.scrollY ?? 0);

  const restoreScroll = (_width: number, height: number) => {
    if (pendingScroll.current <= 0 || height <= pendingScroll.current) return;
    listRef.current?.scrollToOffset({ offset: pendingScroll.current, animated: false });
    pendingScroll.current = 0;
  };

  const changeFilters = (next: DealFilters) => {
    pendingScroll.current = 0;
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters(next);
  };

  // The callbacks read the latest values, so that the cards are not drawn again on every change.
  const latest = useRef({ page, filters, list, saveSession, onOpenDeal, onOpenFlyer });
  useEffect(() => {
    latest.current = { page, filters, list, saveSession, onOpenDeal, onOpenFlyer };
  });
  const keepResults = useCallback(() => {
    const now = latest.current;
    if (now.page) now.saveSession({ filters: now.filters, page: now.page, scrollY: scrollY.current });
  }, []);
  const openDeal = useCallback(
    (offer: DealOffer) => {
      keepResults();
      latest.current.onOpenDeal(offer.productId, offer.flyerId, offer);
    },
    [keepResults],
  );
  const openFlyer = useCallback(
    (offer: DealOffer) => {
      keepResults();
      latest.current.onOpenFlyer(offer.flyerId, offer.productId);
    },
    [keepResults],
  );
  const toggleList = useCallback((offer: DealOffer) => {
    const { list: current } = latest.current;
    if (current.has(offer.productId)) current.remove(offer.productId);
    else current.add(offerAsListItem(offer));
  }, []);

  const placeOf = (offer: DealOffer) => {
    const place = nearestStore(offer);
    return [place?.store.city.trim() ?? offer.city?.trim(), place?.distance].filter(Boolean).join(' · ');
  };

  const filterCount = filters.merchantIds.length + (filters.onSale ? 1 : 0);
  const range = filters.range ? rangeLabel(filters.range) : null;
  const offers = error ? [] : (page?.offers ?? []);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ThemedStatusBar />
      <View style={styles.bar}>
        <HeaderButton icon="chevron-left" onPress={onBack} accessibilityLabel="Back" />
        <View style={styles.field}>
          <TouchableOpacity
            onPress={() => onEditQuery(query)}
            activeOpacity={0.7}
            style={styles.fieldText}
            accessibilityRole="button"
            accessibilityLabel={`Edit search, ${query}`}
          >
            <Icon name="search" />
            <Text style={[styles.query, fonts.regular]} numberOfLines={1}>
              {query}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onEditQuery('')}
            activeOpacity={0.7}
            style={styles.clear}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon name="x" size={iconSizes.control} color={colors.primaryDark} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={offers}
        keyExtractor={offerKey}
        renderItem={({ item }) => (
          <OfferCard
            offer={item}
            place={placeOf(item)}
            inList={list.has(item.productId)}
            onOpen={openDeal}
            onOpenFlyer={openFlyer}
            onToggleList={toggleList}
          />
        )}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        ItemSeparatorComponent={Separator}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        onContentSizeChange={restoreScroll}
        onEndReached={moreFailed ? undefined : loadMore}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.pills}>
              <TouchableOpacity
                onPress={() => setSheet('filter')}
                activeOpacity={0.7}
                style={[styles.pill, filterCount > 0 && styles.pillOn]}
                hitSlop={PILL_SLOP}
                accessibilityRole="button"
                accessibilityLabel={filterCount > 0 ? `Filter, ${filterCount} active` : 'Filter'}
              >
                <Icon name="settings-2" size={iconSizes.small} color={filterCount > 0 ? colors.textOnLime : colors.primaryDark} />
                <Text style={[styles.pillText, fonts.semiBold, filterCount > 0 && styles.pillTextOn]}>
                  {filterCount > 0 ? `Filter · ${filterCount}` : 'Filter'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setSheet('sort')}
                activeOpacity={0.7}
                style={styles.pill}
                hitSlop={PILL_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`Sort by, currently ${sortLabel(filters)}`}
              >
                <Icon name="arrow-down-up" size={iconSizes.small} color={colors.primaryDark} />
                <Text style={[styles.pillText, fonts.semiBold]}>{sortLabel(filters)}</Text>
                <Icon name="chevron-down" size={iconSizes.small} color={colors.primaryDark} />
              </TouchableOpacity>
              {range ? (
                <TouchableOpacity
                  onPress={() => changeFilters({ ...filters, range: undefined })}
                  activeOpacity={0.7}
                  style={[styles.pill, styles.pillOn]}
                  hitSlop={PILL_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={`${range}. Show all prices`}
                >
                  <Text style={[styles.pillText, fonts.semiBold, styles.pillTextOn]}>{range}</Text>
                  <Icon name="x" size={iconSizes.small} color={colors.textOnLime} />
                </TouchableOpacity>
              ) : null}
              {loading && page ? (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Updating deals" />
              ) : null}
            </View>
            <Text style={[styles.title, fonts.bold]} accessibilityRole="header" numberOfLines={2}>
              Deals for {query}
            </Text>
            <Text style={[styles.subtitle, fonts.regular]}>Compare stores. Pick your favourite.</Text>
          </View>
        }
        ListEmptyComponent={
          error ? (
            <View>
              <CalloutCard iconName="wifi-off" title="Couldn't load deals" subtitle={error} />
              <Button label="Try again" variant="secondary" onPress={retry} />
            </View>
          ) : loading ? (
            <View accessible accessibilityLabel="Searching for deals" accessibilityState={{ busy: true }}>
              {[0, 1, 2].map((n) => (
                <View key={n} style={styles.skeleton} />
              ))}
            </View>
          ) : filterCount > 0 || range ? (
            <View>
              <CalloutCard
                iconName="settings-2"
                title="No deals with these filters"
                subtitle="Clear them to see every deal for this search."
              />
              <Button
                label="Clear filters"
                variant="secondary"
                onPress={() => changeFilters({ ...filters, onSale: false, merchantIds: [], range: undefined })}
              />
            </View>
          ) : (
            <View>
              <CalloutCard
                iconName="search"
                title="No deals this week"
                subtitle="No current flyer has this. Try another name or a shorter search."
              />
              <Button label="Change search" variant="secondary" onPress={() => onEditQuery(query)} />
            </View>
          )
        }
        ListFooterComponent={
          offers.length === 0 ? undefined : (
            <View style={styles.footer}>
              {loadingMore ? (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading more deals" />
              ) : moreFailed ? (
                <Button label="Load more deals" variant="secondary" onPress={loadMore} />
              ) : (
                <Text style={[styles.note, fonts.regular]}>
                  Prices in CAD and can change. Check in store before you buy.
                </Text>
              )}
            </View>
          )
        }
      />

      <FilterSheet
        visible={sheet === 'filter'}
        filters={filters}
        stores={page?.stores ?? []}
        onChange={changeFilters}
        onClose={() => setSheet(null)}
      />
      <SortSheet
        visible={sheet === 'sort'}
        filters={filters}
        onChange={changeFilters}
        onClose={() => setSheet(null)}
      />
    </SafeAreaView>
  );
};

const Separator = () => {
                    const styles = useStyles();
                    return <View style={styles.separator} />;
                  };

const PILL_SLOP = { top: 4, bottom: 4 };

const useStyles = createThemedStyles((colors) => ({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: sizes.resultsGutter,
    paddingLeft: spacing.xs,
    paddingVertical: spacing.sm,
  },
  field: {
    ...shadows.card,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.field.height,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWhite,
  },
  fieldText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.field.height,
    paddingLeft: spacing.lg,
  },
  query: {
    flex: 1,
    fontSize: 16,
    color: colors.primaryDark,
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: sizes.resultsGutter,
  },
  header: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.pillHeight,
    paddingHorizontal: 14,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  pillOn: {
    borderColor: colors.accentLime,
    backgroundColor: colors.accentLime,
  },
  pillTextOn: { color: colors.textOnLime },
  pillText: {
    fontSize: sizes.type.small,
    color: colors.primaryDark,
  },
  title: {
    marginTop: spacing.md,
    fontSize: sizes.type.heading,
    color: colors.primaryDark,
  },
  subtitle: {
    marginTop: spacing.xs,
    fontSize: sizes.type.small,
    color: colors.textMutedDark,
  },
  separator: {
    height: 14,
  },
  skeleton: {
    height: 180,
    marginBottom: 14,
    borderRadius: radii.xl,
    backgroundColor: colors.backgroundSubtle,
  },
  footer: {
    minHeight: 48,
    justifyContent: 'center',
    paddingTop: spacing.lg,
  },
  note: {
    fontSize: sizes.type.tiny,
    color: colors.textMutedDark,
  },
}));
