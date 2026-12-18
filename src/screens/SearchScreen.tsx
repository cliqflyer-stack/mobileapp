import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { SvgXml } from 'react-native-svg';
import * as icons from '../components/home/homeIcons';
import { SearchResults, SearchScope } from '../components/home/SearchResults';
import { FilterChip } from '../components/search/FilterChip';
import { SectionHeader } from '../components/search/SectionHeader';
import { DealTicket } from '../components/ui/DealTicket';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { useFavoriteStores } from '../context/FavoriteStoresContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { DealOffer, DealPage, NO_FILTERS, offerAsListItem, offerKey } from '../data/dealData';
import { StoreFlyer } from '../data/flyerData';
import { formatPrice, unitLabel } from '../data/listData';
import { useHomeSearch } from '../hooks/useHomeSearch';
import { useInterFonts } from '../hooks/useInterFonts';
import { useNearestStore } from '../hooks/useNearestStore';
import { useRecentSearches } from '../hooks/useRecentSearches';
import { getFlyers } from '../services/api';
import { searchOffers } from '../services/offersApi';
import { addRecentSearch, clearRecentSearches } from '../services/recentSearches';
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH, StoreRef } from '../services/searchApi';
import { colors, radii, search as sizes, spacing } from '../theme';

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
  onAskAi,
}) => {
  const fonts = useInterFonts();
  const fieldRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const suggestions = useHomeSearch(query);
  const favorites = useFavoriteStores();
  const recent = useRecentSearches();
  const list = useShoppingList();
  const nearestStore = useNearestStore(cityId);
  const [scope, setScope] = useState<SearchScope>('all');
  const [managing, setManaging] = useState(false);
  /** This week's flyers, searched on the phone when the API cannot be reached. */
  const [flyers, setFlyers] = useState<StoreFlyer[]>([]);
  const [matches, setMatches] = useState<{ query: string; page: DealPage } | null>(null);

  const focusOnArrival = useRef(takeFocus);
  useEffect(() => {
    if (focusOnArrival.current()) fieldRef.current?.focus();
  }, []);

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

  const placeOf = (offer: DealOffer) => {
    const place = nearestStore(offer);
    return [offer.merchantName, place?.store.city.trim() ?? offer.city?.trim(), place?.distance]
      .filter(Boolean)
      .join(' · ');
  };

  const shownMatches = matches && matches.query === latest && matches.page.total > 0 ? matches : null;
  const hasShortcuts = favorites.stores.length > 0 || recent.length > 0;
  const total = shownMatches?.page.total ?? 0;

  return (
    <ScreenWrapper
      contentContainerStyle={styles.content}
      scrollProps={{ keyboardDismissMode: 'on-drag' }}
      header={
        <View style={styles.nav}>
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            style={styles.navButton}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Feather name="arrow-left" size={20} color={colors.primaryDark} />
          </TouchableOpacity>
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
            <SvgXml xml={icons.chevronDown} />
          </TouchableOpacity>
          <View style={styles.navButton} />
        </View>
      }
    >
      <Text style={[styles.title, fonts.bold]} accessibilityRole="header" maxFontSizeMultiplier={1.8}>
        Find your favourites.
      </Text>

      <View style={styles.field}>
        <SvgXml xml={icons.fieldSearch} />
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
            <Feather name="x" size={18} color={colors.textMutedDark} />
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
              <Feather name="arrow-right" size={16} color={colors.primary} />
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
          {favorites.stores.length > 0 && (
            <>
              <SectionHeader
                title="Favourite stores"
                action={managing ? 'Done' : 'Manage'}
                onAction={() => setManaging((value) => !value)}
                actionLabel={managing ? 'Finish managing favourite stores' : 'Manage favourite stores'}
              />
              <View style={styles.chips}>
                {favorites.stores.map((store) => (
                  <FilterChip
                    key={store.merchantId}
                    label={store.name}
                    icon={<Feather name={managing ? 'x' : 'heart'} size={11} color={colors.primaryDark} />}
                    onPress={() => {
                      if (managing) favorites.toggle(store);
                      else {
                        const { name, ...brand } = store;
                        onOpenStore({ ...brand, title: name, subtitle: 'Current flyers' });
                      }
                    }}
                    accessibilityLabel={
                      managing ? `Remove ${store.name} from favourites` : `${store.name}. Show its flyers`
                    }
                  />
                ))}
              </View>
            </>
          )}

          {recent.length > 0 && (
            <>
              <SectionHeader
                title="Recent searches"
                action="Clear"
                onAction={() => void clearRecentSearches()}
                actionLabel="Clear recent searches"
              />
              {recent.map((term) => (
                <TouchableOpacity
                  key={term}
                  onPress={() => submit(term)}
                  activeOpacity={0.7}
                  style={styles.recent}
                  accessibilityRole="button"
                  accessibilityLabel={`Search for ${term} again`}
                >
                  <View style={styles.recentIcon}>
                    <MaterialCommunityIcons name="history" size={20} color={colors.primaryDark} />
                  </View>
                  <Text style={[styles.recentText, fonts.semiBold]} numberOfLines={1}>
                    {term}
                  </Text>
                  <Feather name="arrow-up-right" size={14} color={colors.primary} />
                </TouchableOpacity>
              ))}
            </>
          )}

          {!hasShortcuts && (
            <Text style={[styles.hint, fonts.regular]}>
              Search for a product, store or flyer. Your searches and the stores you mark with a heart show up here.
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
                <SvgXml xml={icons.info} />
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

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: sizes.gutter,
  },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Lines the arrow, not its touch area, up with the page margin.
    paddingHorizontal: sizes.gutter - spacing.md,
  },
  navButton: {
    width: sizes.touch,
    height: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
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
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 58,
  },
  recentIcon: {
    width: sizes.iconTile,
    height: sizes.iconTile,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sageContainer,
  },
  recentText: {
    flex: 1,
    fontSize: sizes.type.body,
    color: colors.primaryDark,
  },
  hint: {
    marginTop: spacing['2xl'],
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
    color: colors.primaryDark,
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
});
