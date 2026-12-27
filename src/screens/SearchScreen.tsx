import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { TitleHeader } from '../components/ui/AppHeader';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { SearchResults, SearchScope } from '../components/home/SearchResults';
import { FilterChip } from '../components/search/FilterChip';
import { RecentSearchPill } from '../components/search/RecentSearchPill';
import { SectionHeader } from '../components/search/SectionHeader';
import { DealTicket } from '../components/ui/DealTicket';
import { StoreLogo } from '../components/ui/StoreLogo';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { useFavoriteStores } from '../context/FavoriteStoresContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { DealOffer, DealPage, NO_FILTERS, offerAsListItem, offerKey } from '../data/dealData';
import { StoreFlyer } from '../data/flyerData';
import { formatPrice, unitLabel } from '../data/listData';
import { useFocusOnArrival } from '../hooks/useFocusOnArrival';
import { useHomeSearch } from '../hooks/useHomeSearch';
import { useInterFonts } from '../hooks/useInterFonts';
import { useNearestStore } from '../hooks/useNearestStore';
import { useRecentSearches } from '../hooks/useRecentSearches';
import { getFlyers } from '../services/api';
import { searchOffers } from '../services/offersApi';
import { confirmAction } from '../services/feedback';
import { addRecentSearch, clearRecentSearches, removeRecentSearch } from '../services/recentSearches';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH, StoreRef } from '../services/searchApi';
import { createThemedStyles, radii, search as sizes, spacing, useTheme, iconSizes } from '../theme';

interface SearchScreenProps {
  /** Held by the app, so it is still there on the way back from a result. */
  query: string;
  onQueryChange: (query: string) => void;
  /** Read once on arrival: true when the field should be ready to type in. */
  takeFocus: () => boolean;
  cityId?: string;
  /** The chosen city, e.g. "Markham, ON". */
  cityName?: string;
  onBack: () => void;
  onLocationPress: () => void;
  onSubmit: (query: string) => void;
  onOpenDeal: (productId: string, flyerId: string, offer?: DealOffer) => void;
  onOpenFlyer: (flyerId: string, productId?: string) => void;
  onOpenStore: (store: StoreRef) => void;
  onEditFavorites: () => void;
  onAskAi: (query: string) => void;
}

const SCOPES: { id: SearchScope; label: string }[] = [
  { id: 'all', label: 'All deals' },
  { id: 'flyers', label: 'Flyers' },
  { id: 'stores', label: 'Stores' },
];
/** Most offers shown under "Your matches"; the rest are one tap away. */
const MATCHES = 3;

/** The search page (Figma 8:28181): suggestions while typing, the shopper's own shortcuts before. */
export const SearchScreen: React.FC<SearchScreenProps> = ({
  query,
  onQueryChange,
  takeFocus,
  cityId,
  cityName,
  onBack,
  onLocationPress,
  onSubmit,
  onOpenDeal,
  onOpenFlyer,
  onOpenStore,
  onEditFavorites,
  onAskAi,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const fonts = useInterFonts();
  const fieldRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const suggestions = useHomeSearch(query);
  const favorites = useFavoriteStores();
  const recent = useRecentSearches();
  const list = useShoppingList();
  const nearestStore = useNearestStore(cityId);
  const [scope, setScope] = useState<SearchScope>('all');
  /** A tap on a recent search removes it instead of searching again. */
  const [editingRecent, setEditingRecent] = useState(false);
  /** This week's flyers, searched on the phone when the API cannot be reached. */
  const [flyers, setFlyers] = useState<StoreFlyer[]>([]);
  const [matches, setMatches] = useState<{ query: string; page: DealPage } | null>(null);

  useFocusOnArrival(fieldRef, takeFocus);

  useEffect(() => {
    let active = true;
    const show = (loaded: StoreFlyer[]) => active && setFlyers(loaded);
    getFlyers(show).then(show).catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // An extra: without an answer the section stays hidden.
  const latest = recent[0];
  useEffect(() => {
    if (!latest) return;
    const controller = new AbortController();
    searchOffers({ query: latest, cityId, filters: NO_FILTERS, limit: MATCHES }, controller.signal)
      .then((page) => !controller.signal.aborted && setMatches({ query: latest, page }))
      .catch(() => undefined);
    return () => controller.abort();
  }, [latest, cityId]);

  const submit = (text: string) => {
    const term = text.trim().replace(/\s+/g, ' ');
    if (term.length < MIN_SEARCH_LENGTH) return;
    void addRecentSearch(term);
    onSubmit(term);
  };

  const removeRecent = (term: string) => {
    if (recent.length === 1) setEditingRecent(false);
    void removeRecentSearch(term);
  };

  const clearRecent = async () => {
    const sure = await confirmAction('Clear recent searches?', 'This removes all of them from this phone.', 'Clear all');
    if (!sure) return;
    setEditingRecent(false);
    await clearRecentSearches();
  };

  const placeOf = (offer: DealOffer) => {
    const place = nearestStore(offer);
    return [offer.merchantName, place?.store.city.trim() ?? offer.city?.trim(), place?.distance]
      .filter(Boolean)
      .join(' · ');
  };

  const shownMatches = matches && matches.query === latest && matches.page.total > 0 ? matches : null;
  const total = shownMatches?.page.total ?? 0;

  return (
    <ScreenWrapper
      clearsTabBar
      contentContainerStyle={styles.content}
      scrollProps={{ keyboardDismissMode: 'on-drag' }}
      header={
        <TitleHeader
          pinned
          onBack={onBack}
          title={
            <TouchableOpacity
              onPress={onLocationPress}
              activeOpacity={0.7}
              style={styles.location}
              accessibilityRole="button"
              accessibilityLabel={cityName ? `Change location, currently ${cityName}` : 'Choose your location'}
            >
              <Text style={[styles.locationText, fonts.semiBold]} numberOfLines={1}>
                {(cityName ?? 'Choose location').toUpperCase()}
              </Text>
              <Icon name="chevron-down" size={iconSizes.inline} color={colors.textMutedDark} />
            </TouchableOpacity>
          }
        />
      }
    >
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header" maxFontSizeMultiplier={1.8}>
        Find your favourites.
      </Text>

      <View style={styles.field}>
        <Icon name="search" />
        <TextInput
          ref={fieldRef}
          style={[styles.input, fonts.regular]}
          placeholder="Pepsi, Coke"
          placeholderTextColor={colors.textMutedDark}
          value={query}
          onChangeText={onQueryChange}
          // The field's own text: the state can still be a keystroke behind.
          onSubmitEditing={(event) => submit(event.nativeEvent.text)}
          maxLength={MAX_SEARCH_LENGTH}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search stores, flyers and products"
        />
        {query.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              onQueryChange('');
              fieldRef.current?.focus();
            }}
            hitSlop={CLEAR_SLOP}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon name="x" size={iconSizes.control} color={colors.textMutedDark} />
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.chips, styles.scopes]}>
        {SCOPES.map(({ id, label }) => (
          <FilterChip key={id} label={label} selected={scope === id} onPress={() => setScope(id)} />
        ))}
      </View>

      {suggestions.active ? (
        <>
          {scope === 'all' && (
            <TouchableOpacity
              onPress={() => submit(query)}
              activeOpacity={0.7}
              style={styles.seeAll}
              accessibilityRole="button"
            >
              <Text style={[styles.seeAllText, fonts.semiBold]} numberOfLines={1}>
                See all deals for “{suggestions.term}”
              </Text>
              <Icon name="arrow-right" size={iconSizes.small} color={colors.primary} />
            </TouchableOpacity>
          )}
          <SearchResults
            scope={scope}
            query={suggestions.term}
            results={suggestions.results}
            loading={suggestions.loading}
            failed={suggestions.failed}
            onRetry={suggestions.retry}
            flyers={flyers}
            onOpenFlyer={onOpenFlyer}
            onOpenStore={onOpenStore}
            onOpenDeal={onOpenDeal}
          />
        </>
      ) : (
        <>
          <SectionHeader
            title="Favourite stores"
            action={favorites.stores.length > 0 ? 'Edit' : undefined}
            onAction={onEditFavorites}
            actionLabel="Edit favourite stores"
          />
          {favorites.stores.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              style={styles.storeRow}
              contentContainerStyle={styles.storeRowContent}
            >
              {favorites.stores.map((store) => (
                <TouchableOpacity
                  key={store.merchantId}
                  onPress={() => {
                    const { name, ...brand } = store;
                    onOpenStore({ ...brand, title: name, subtitle: 'Current flyers' });
                  }}
                  activeOpacity={0.7}
                  style={styles.store}
                  accessibilityRole="button"
                  accessibilityLabel={`${store.name}. Show its flyers`}
                >
                  <StoreLogo {...store} />
                  <Text style={[styles.storeName, fonts.regular]} numberOfLines={2} maxFontSizeMultiplier={1.6}>
                    {store.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : (
            <Button
              label="Add favourite stores"
              variant="secondary"
              iconName="heart"
              onPress={onEditFavorites}
              style={styles.addStores}
            />
          )}

          {recent.length > 0 ? (
            <>
              <SectionHeader
                title="Recent searches"
                action={editingRecent ? 'Done' : 'Edit'}
                onAction={() => setEditingRecent((value) => !value)}
                actionLabel={editingRecent ? 'Finish editing recent searches' : 'Edit recent searches'}
              />
              <View style={styles.recents}>
                {recent.map((term) => (
                  <RecentSearchPill
                    key={term}
                    term={term}
                    editing={editingRecent}
                    onPress={() => (editingRecent ? removeRecent(term) : submit(term))}
                  />
                ))}
              </View>
              {editingRecent ? (
                <TouchableOpacity
                  onPress={() => void clearRecent()}
                  activeOpacity={0.7}
                  style={styles.clearAll}
                  accessibilityRole="button"
                  accessibilityLabel="Clear all recent searches"
                >
                  <Text style={[styles.clearAllText, fonts.semiBold]}>Clear all</Text>
                </TouchableOpacity>
              ) : null}
            </>
          ) : (
            <Text style={[styles.hint, fonts.regular]}>
              Search for a product, store or flyer. Your recent searches show up here.
            </Text>
          )}

          {shownMatches && (
            <>
              <SectionHeader
                title="Your matches"
                action={`${total} ${total === 1 ? 'offer' : 'offers'}`}
                onAction={() => onSubmit(shownMatches.query)}
                actionLabel={`See all ${total} offers for ${shownMatches.query}`}
              />
              <View style={styles.matches}>
                {shownMatches.page.offers.map((offer) => (
                  <DealTicket
                    key={offerKey(offer)}
                    productImage={offer.imageUrl ? { uri: offer.imageUrl } : undefined}
                    storeName={placeOf(offer)}
                    title={offer.name}
                    details={unitLabel(offer.unit)}
                    price={offer.priceCents === null ? 'See flyer' : formatPrice(offer.priceCents)}
                    isAdded={list.has(offer.productId)}
                    onAdd={() =>
                      list.has(offer.productId) ? list.remove(offer.productId) : list.add(offerAsListItem(offer))
                    }
                    onPress={() => onOpenDeal(offer.productId, offer.flyerId, offer)}
                  />
                ))}
              </View>

              <TouchableOpacity
                onPress={() => onAskAi(shownMatches.query)}
                activeOpacity={0.8}
                style={styles.ai}
                accessibilityRole="button"
                accessibilityLabel={`Let SwippeAI compare ${shownMatches.query}`}
              >
                <Text style={[styles.aiText, fonts.regular]}>✦ Let SwippeAI compare these →</Text>
              </TouchableOpacity>

              <View style={styles.note}>
                <Icon name="info" size={iconSizes.inline} color={colors.textMutedDark} />
                <Text style={[styles.noteText, fonts.regular]}>
                  Prices in CAD and can change. Check in store before you buy.
                </Text>
              </View>
            </>
          )}
        </>
      )}

      <View style={styles.dockSpacer} />
    </ScreenWrapper>
  );
};

const CLEAR_SLOP = { top: 13, bottom: 13, left: 13, right: 13 };

const useStyles = createThemedStyles((colors) => ({
  content: {
    paddingHorizontal: sizes.gutter,
  },
  location: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: sizes.touch,
  },
  locationText: {
    flexShrink: 1,
    fontSize: sizes.type.tiny,
    color: colors.textMutedDark,
  },
  title: {
    fontSize: sizes.type.title,
    letterSpacing: -0.5,
    color: colors.primaryDark,
    marginBottom: spacing.lg,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: sizes.field.height,
    paddingHorizontal: spacing.lg,
    borderRadius: sizes.field.radius,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: spacing.md,
    fontSize: sizes.type.body,
    color: colors.primaryDark,
    // Web: the field's own border is enough, without the browser's focus ring inside it.
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid' as const, outlineWidth: 0 } : null),
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
    rowGap: spacing.lg,
  },
  scopes: {
    marginTop: 18,
  },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.touch,
    marginTop: spacing.md,
    marginBottom: -spacing.sm,
  },
  seeAllText: {
    flexShrink: 1,
    fontSize: sizes.type.body,
    color: colors.primary,
  },
  // Runs to the edges of the screen, so logos scroll off it instead of stopping at the margin.
  storeRow: {
    flexGrow: 0,
    marginHorizontal: -sizes.gutter,
  },
  storeRowContent: {
    gap: spacing.sm,
    // Half of the space around a logo in its cell, so the first one lines up with the title.
    paddingHorizontal: sizes.gutter - (sizes.storeCell - sizes.storeLogo) / 2,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  store: {
    width: sizes.storeCell,
    alignItems: 'center',
    gap: spacing.sm,
  },
  storeName: {
    fontSize: sizes.type.small,
    textAlign: 'center',
    color: colors.primaryDark,
  },
  addStores: {
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  recents: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  clearAll: {
    alignSelf: 'flex-start',
    minHeight: sizes.touch,
    justifyContent: 'center',
  },
  clearAllText: {
    fontSize: sizes.type.body,
    color: colors.error,
  },
  hint: {
    marginTop: spacing.md,
    fontSize: sizes.type.body,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  matches: {
    marginTop: spacing.sm,
  },
  ai: {
    minHeight: sizes.touch,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.accentLime,
  },
  aiText: {
    fontSize: 13,
    color: colors.textOnLime,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  noteText: {
    flex: 1,
    fontSize: sizes.type.tiny,
    color: colors.textMutedDark,
  },
  dockSpacer: {
    height: 80,
  },
}));
