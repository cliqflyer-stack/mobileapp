import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { createThemedStyles, radii, spacing, useTheme, iconSizes } from '../theme';
import {
  ScreenWrapper,
  FlyerCard,
  DealTicket,
  BrandLogo,
  CalloutCard,
  Button,
} from '../components/ui';
import { FlyerCarousel } from '../components/home/FlyerCarousel';
import { useInterFonts } from '../hooks/useInterFonts';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { favoriteFromFlyer, useFavoriteStores } from '../context/FavoriteStoresContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { cleanName, MY_LIST } from '../data/listData';
import {
  ALL_STORES_CATEGORY_ID,
  getFlyers,
  getDeals,
  getCategories,
  Category,
  DynamicDeal,
} from '../services/api';
import { StoreFlyer } from '../data/flyerData';
import { Icon } from '../components/ui/Icon';
import { useTourTarget } from '../components/tour/TourTargets';

interface ExploreScreenProps {
  onLocationPress?: () => void;
  /** The chosen city, e.g. "Markham, ON". */
  cityName?: string;
  /** Opens the search page. */
  onSearchPress: () => void;
  onMapPress?: () => void;
  /** Opens a flyer, zoomed in on a product when one is given. */
  /** `listIds` are the flyers shown on the page, in order. */
  onFlyerPress?: (flyerId: string, productId?: string, listIds?: string[]) => void;
  /** Opens every flyer of the chosen category, null for every store. */
  onSeeAllFlyers: (category: Category | null) => void;
}

/** Page side margin (Figma 8:28080). */
const GUTTER = spacing['2xl'];
/** Most stores shown in the "This week's flyers" carousel. */
const CAROUSEL_LIMIT = 5;
/** Height range of a tall flyer card's picture. */
const TALL_IMAGE = { min: 200, max: 418 };
const HEADER_BUTTON_WIDTH = 38;
/** From the edge of the header's search button to the icon in it. */
const HEADER_ICON_INSET = (HEADER_BUTTON_WIDTH - iconSizes.standard) / 2;
/** How far the page scrolls before the search row is out of sight: its top margin and height. */
const SEARCH_ROW_END = spacing.sm + 48;
/** How long the header's search button takes to appear or leave. */
const REVEAL_MS = 180;

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  onLocationPress,
  cityName,
  onSearchPress,
  onMapPress,
  onFlyerPress,
  onSeeAllFlyers,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  /** The tapped chip, null until one is tapped. */
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  /** The heart beside the chips: only the favourite stores, instead of a category. */
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  /** Null until the first answer from the API or the cache. */
  const [loadedFlyers, setLoadedFlyers] = useState<StoreFlyer[] | null>(null);
  const [flyersFailed, setFlyersFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(true);
  /** Null until the deals feed has answered. */
  const [dynamicDeals, setDynamicDeals] = useState<DynamicDeal[] | null>(null);
  const favoriteStores = useFavoriteStores();
  const list = useShoppingList();
  const [columnWidth, setColumnWidth] = useState(0);
  const fonts = useInterFonts();
  const reduceMotion = useReduceMotion();
  // What the first-time tour points at on this page.
  const locationTarget = useTourTarget('location');
  const searchTarget = useTourTarget('search');
  const flyersTarget = useTourTarget('flyers');

  // Scrolling fades the search row out. Once it is gone, the header offers search instead.
  const scrollY = useSharedValue(0);
  const reveal = useSharedValue(0);
  const [searchHidden, setSearchHidden] = useState(false);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  useAnimatedReaction(
    () => scrollY.value >= SEARCH_ROW_END,
    (hidden, previous) => {
      if (hidden !== previous) scheduleOnRN(setSearchHidden, hidden);
    },
  );
  useEffect(() => {
    reveal.value = withTiming(searchHidden ? 1 : 0, { duration: reduceMotion ? 0 : REVEAL_MS });
  }, [searchHidden, reduceMotion, reveal]);

  const searchRowStyle = useAnimatedStyle(() => {
    const gone = interpolate(scrollY.value, [0, SEARCH_ROW_END], [0, 1], Extrapolation.CLAMP);
    return { opacity: 1 - gone, transform: [{ scale: 1 - 0.04 * gone }] };
  });
  const searchButtonStyle = useAnimatedStyle(() => ({
    width: HEADER_BUTTON_WIDTH * reveal.value,
    // Space after the city, and the icon (not its touch area) on the page margin. Neither while hidden.
    marginLeft: spacing.sm * reveal.value,
    marginRight: -HEADER_ICON_INSET * reveal.value,
    opacity: reveal.value,
    transform: [{ scale: 0.6 + 0.4 * reveal.value }],
  }));
  const headerLineStyle = useAnimatedStyle(() => ({ opacity: reveal.value }));

  // Each section loads on its own, so one failing request does not empty the others.
  useEffect(() => {
    let isMounted = true;
    const whenMounted = <T,>(set: (value: T) => void) => (value: T) => {
      if (isMounted) set(value);
    };
    getFlyers(whenMounted(setLoadedFlyers))
      .then(whenMounted(setLoadedFlyers))
      .catch(() => isMounted && setFlyersFailed(true));
    // Chips and deals are extras: without an answer their sections stay hidden.
    getCategories(whenMounted(setCategories)).then(whenMounted(setCategories)).catch(() => {});
    getDeals(whenMounted(setDynamicDeals)).then(whenMounted(setDynamicDeals)).catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // The API's first category until one is tapped, or when the tapped one has since been removed.
  const activeCategory = categories.find((c) => c.id === selectedCategory) ?? categories[0];
  // Everything below the chips shows only the stores of the chosen category, or the favourite ones.
  const inCategory = ({ categoryId }: { categoryId?: string | null }) =>
    !activeCategory || activeCategory.id === ALL_STORES_CATEGORY_ID || categoryId === activeCategory.id;
  const isShown = (item: { categoryId?: string | null; merchantId: string | null }) =>
    favoritesOnly ? favoriteStores.has(item.merchantId) : inCategory(item);
  const dynamicFlyers = (loadedFlyers ?? []).filter(isShown);
  const hasNoFlyers = loadedFlyers?.length === 0;
  const noneShown = loadedFlyers !== null && dynamicFlyers.length === 0;
  const deals = (dynamicDeals ?? []).filter(isShown);
  const couldNotLoad = flyersFailed && loadedFlyers === null;
  // The banner advertises the biggest price cut found on the current flyers.
  const largeText = useWindowDimensions().fontScale > 1.3;
  const bestOffer = dynamicFlyers.reduce<StoreFlyer | null>(
    (best, flyer) =>
      (flyer.discountPercent ?? 0) > (best?.discountPercent ?? 0) ? flyer : best,
    null,
  );

  const retry = () => {
    setFlyersFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const showToast = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  /** Pull to refresh: asks the API again, keeping what is on screen when it does not answer. */
  const refresh = async () => {
    setRefreshing(true);
    const [flyers, newCategories, newDeals] = await Promise.allSettled([
      getFlyers(undefined, { forceRefresh: true }),
      getCategories(undefined, { forceRefresh: true }),
      getDeals(undefined, { forceRefresh: true }),
    ]);
    if (!mounted.current) return;
    setRefreshing(false);
    if (flyers.status === 'fulfilled') setLoadedFlyers(flyers.value);
    if (newCategories.status === 'fulfilled') setCategories(newCategories.value);
    if (newDeals.status === 'fulfilled') setDynamicDeals(newDeals.value);
    if (flyers.status === 'rejected') {
      showToast("Couldn't refresh", 'Check your connection and try again.');
    }
  };

  // The heart belongs to the store, so every flyer of it shows the same one.
  const favorites = new Set(dynamicFlyers.filter((f) => favoriteStores.has(f.merchantId)).map((f) => f.id));
  const toggleFavorite = (flyerId: string) => {
    const flyer = dynamicFlyers.find((f) => f.id === flyerId);
    const store = flyer && favoriteFromFlyer(flyer);
    if (store) favoriteStores.toggle(store);
  };

  /** The list item a deal stands for: its product, or what was typed in for it when it has none. */
  const listedAs = ({ product, title, merchantId }: DynamicDeal) => {
    if (product) return list.has(product.productId) ? product.productId : undefined;
    const name = cleanName(title);
    return list.items.find((i) => i.source === 'custom' && i.name === name && i.merchantId === merchantId)?.productId;
  };
  const toggleDeal = (deal: DynamicDeal) => {
    const listed = listedAs(deal);
    if (listed) list.remove(listed);
    else if (deal.product) list.add(deal.product);
    else {
      const { merchantId, storeName } = deal;
      list.addCustom(deal.title, merchantId ? { merchantId, merchantName: storeName } : MY_LIST);
    }
  };

  const openFlyer = (flyerId: string, productId?: string) => 
    onFlyerPress?.(flyerId, productId, dynamicFlyers.map((flyer) => flyer.id));
  /** Opens a deal's flyer on its product, or the store's flyer when it names none. Undefined without either. */
  const dealOpener = ({ flyerId, merchantId, product }: DynamicDeal) => {
    const target = flyerId ?? (merchantId && loadedFlyers?.find((f) => f.merchantId === merchantId)?.id);
    return target ? () => openFlyer(target, product?.productId) : undefined;
  };
  const openMap = onMapPress || (() => showToast('Map', 'Opening neighbourhood map'));

  return (
    <View style={styles.outerContainer}>
      <ScreenWrapper
        scrollable
        clearsTabBar
        contentContainerStyle={styles.scrollContent}
        style={styles.screenWrapper}
        scrollProps={{
          ScrollComponent: Animated.ScrollView,
          onScroll,
          scrollEventThrottle: 16,
          // react-native-web has no pull gesture; there the browser's own reload does this.
          refreshControl:
            Platform.OS === 'web' ? undefined : (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={colors.primary}
                colors={[colors.primary]}
                progressBackgroundColor={colors.surfaceWhite}
              />
            ),
        }}
        header={
          <View style={styles.header}>
            {/* Brand Row */}
            <View style={styles.brandRow}>
              <BrandLogo height={32} />

              <View style={styles.headerActions}>
                <TouchableOpacity
                  {...locationTarget}
                  onPress={onLocationPress || (() => showToast('Location', `${cityName ?? 'No city'} selected`))}
                  activeOpacity={0.7}
                  style={styles.locationPill}
                  hitSlop={LOCATION_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={cityName ? `Change location, currently ${cityName}` : 'Choose your location'}
                >
                  <Text style={[styles.locationText, fonts.semiBold]} numberOfLines={1}>
                    {(cityName ?? 'Choose location').toUpperCase()}
                  </Text>
                  <Icon name="chevron-down" size={iconSizes.inline} color={colors.textMutedDark} />
                </TouchableOpacity>

                {/* Only when the search field has scrolled out of sight */}
                <Animated.View
                  style={[styles.headerSearch, searchButtonStyle]}
                  pointerEvents={searchHidden ? 'auto' : 'none'}
                  accessibilityElementsHidden={!searchHidden}
                  importantForAccessibility={searchHidden ? 'auto' : 'no-hide-descendants'}
                  aria-hidden={!searchHidden}
                >
                  <TouchableOpacity
                    onPress={onSearchPress}
                    disabled={!searchHidden}
                    activeOpacity={0.7}
                    style={styles.headerButton}
                    accessibilityRole="button"
                    accessibilityLabel="Search"
                  >
                    <Icon name="search" />
                  </TouchableOpacity>
                </Animated.View>
              </View>
            </View>
            <Animated.View style={[styles.headerLine, headerLineStyle]} />
          </View>
        }
      >
        <View onLayout={(e) => setColumnWidth(e.nativeEvent.layout.width)}>
          {/* Search + Map */}
          <Animated.View {...searchTarget} style={[styles.discoveryRow, searchRowStyle]}>
            <TouchableOpacity
              onPress={onSearchPress}
              activeOpacity={0.8}
              style={styles.searchContainer}
              accessibilityRole="search"
              accessibilityLabel="Search stores, flyers and products"
            >
              <Icon name="search" />
              <Text style={[styles.searchPlaceholder, fonts.regular]} numberOfLines={1}>
                Search stores, flyers &amp; products
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mapQuickAction}
              onPress={openMap}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="View map"
            >
              <Icon name="map" size={iconSizes.control} />
              <Text style={[styles.quickActionLabel, fonts.bold]}>Map</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Categories Horizontal Scroll */}
          {categories.length > 0 && (
          <View style={styles.categoriesSection}>
            {/* Stays put: the chips scroll out of sight at the line. */}
            <TouchableOpacity
              onPress={() => setFavoritesOnly((on) => !on)}
              activeOpacity={0.7}
              style={styles.favoritesFilter}
              accessibilityRole="button"
              accessibilityState={{ selected: favoritesOnly }}
              accessibilityLabel="Show only favourite stores"
            >
              <View style={styles.favoritesIcon}>
                <Icon name="heart" filled color={favoritesOnly ? colors.favourite : colors.textMuted} />
              </View>
            </TouchableOpacity>
            <View style={styles.categoriesDivider} />
            <ScrollView
              horizontal
              style={styles.categoriesScroll}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.categoriesContent}
            >
              {categories.map((cat) => {
                const isSelected = !favoritesOnly && cat.id === activeCategory?.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => {
                      setFavoritesOnly(false);
                      setSelectedCategory(cat.id);
                    }}
                    activeOpacity={0.8}
                    style={[
                      styles.categoryBadge,
                      isSelected ? styles.categoryBadgeActive : styles.categoryBadgeInactive,
                    ]}
                    hitSlop={CHIP_SLOP}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`Filter by ${cat.name}`}
                  >
                    <Text
                      style={[
                        styles.categoryBadgeText,
                        fonts.semiBold,
                        isSelected
                          ? styles.categoryBadgeTextActive
                          : styles.categoryBadgeTextInactive,
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
          )}

          {/* Savings Banner: only when a current flyer really shows a price cut */}
          {bestOffer && (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => openFlyer(bestOffer.id)}
              style={[styles.savingsBanner, largeText && styles.savingsBannerStacked]}
              accessibilityRole="button"
              accessibilityLabel={`Up to ${bestOffer.discountPercent}% off at ${bestOffer.storeName}. Open flyer`}
            >
              {/* Decorative: the button's label carries the offer, so the number need not grow far. */}
              <Text style={[styles.bannerPercentText, fonts.extraBold]} maxFontSizeMultiplier={1.3}>
                {bestOffer.discountPercent}%
              </Text>
              <View style={[styles.bannerCopy, largeText && styles.bannerCopyStacked]}>
                <Text style={[styles.bannerHeadline, fonts.regular]}>Little prices. Big plans.</Text>
                <Text style={[styles.bannerSubhead, fonts.regular]}>
                  Up to {bestOffer.discountPercent}% off at {bestOffer.storeName} this week →
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* This week's flyers: the first stores, swiped sideways */}
          <View {...flyersTarget} collapsable={false} style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, fonts.bold]} accessibilityRole="header">
                This week&apos;s flyers
              </Text>
              {/* The page behind it has no favourites filter; the cards below already show them all. */}
              {dynamicFlyers.length > 0 && !favoritesOnly && (
                <TouchableOpacity
                  onPress={() =>
                    onSeeAllFlyers(
                      activeCategory && activeCategory.id !== ALL_STORES_CATEGORY_ID ? activeCategory : null,
                    )
                  }
                  activeOpacity={0.7}
                  hitSlop={LINK_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="See all of this week's flyers"
                >
                  <Text style={[styles.sectionLink, fonts.semiBold]}>See all</Text>
                </TouchableOpacity>
              )}
            </View>

            {couldNotLoad ? (
              <>
                <CalloutCard
                  iconName="wifi-off"
                  title="Couldn't load flyers"
                  subtitle="Check your connection and try again."
                />
                <Button label="Try again" variant="secondary" onPress={retry} />
              </>
            ) : hasNoFlyers ? (
              <CalloutCard
                iconName="newspaper"
                title="No flyers this week"
                subtitle="New flyers show up here as stores publish them."
              />
            ) : noneShown && favoritesOnly ? (
              <CalloutCard
                iconName="heart"
                title={favoriteStores.stores.length === 0 ? 'No favourite stores yet' : 'Nothing from your favourites this week'}
                subtitle={
                  favoriteStores.stores.length === 0
                    ? 'Tap the heart on a flyer and its store shows up here.'
                    : 'Their new flyers show up here as they are published.'
                }
              />
            ) : noneShown ? (
              <CalloutCard
                iconName="newspaper"
                title={`Nothing in ${activeCategory?.name} this week`}
                subtitle="Pick another category to see more flyers."
              />
            ) : (
              <FlyerCarousel
                // A new filter starts at its first store.
                key={favoritesOnly ? 'favorites' : (activeCategory?.id ?? ALL_STORES_CATEGORY_ID)}
                flyers={dynamicFlyers.slice(0, CAROUSEL_LIMIT)}
                gutter={GUTTER}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onFlyerPress={openFlyer}
              />
            )}
          </View>

          {/* Every store after the first, as a tall card with its deals */}
          <View style={styles.tallCards}>
            {dynamicFlyers.slice(1).map((flyer) => (
              <FlyerCard
                key={flyer.id}
                storeName={flyer.storeName}
                storeInitial={flyer.storeLogoInitial}
                storeLogoBg={flyer.storeLogoBg}
                storeLogoColor={flyer.storeLogoColor}
                badgeText={flyer.badgeText}
                badgeVariant={flyer.badgeVariant === 'dark' ? 'dark' : 'lime'}
                flyerSubtitle={flyer.flyerDate}
                imageSource={flyer.flyerImage}
                imageHeight={Math.round(
                  Math.min(TALL_IMAGE.max, Math.max(TALL_IMAGE.min, columnWidth * flyer.flyerAspectRatio)),
                )}
                isFavorite={favorites.has(flyer.id)}
                onToggleFavorite={() => toggleFavorite(flyer.id)}
                onPress={() => openFlyer(flyer.id)}
              />
            ))}
          </View>

          {/* Section: Deals near you */}
          {/* An empty feed keeps the heading, so the map stays one tap away. */}
          {dynamicDeals !== null && (deals.length > 0 || dynamicFlyers.length > 0) && (
            <>
              <View style={[styles.sectionHeaderRow, styles.section, styles.dealsHeading]}>
                <Text style={[styles.sectionTitle, fonts.bold]} accessibilityRole="header">
                  Deals near you
                </Text>
                <TouchableOpacity
                  onPress={openMap}
                  activeOpacity={0.7}
                  hitSlop={LINK_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel="View map"
                >
                  <Text style={[styles.sectionLink, fonts.semiBold]}>View map</Text>
                </TouchableOpacity>
              </View>

              {deals.length === 0 && (
                <CalloutCard
                  iconName="tag"
                  title="No deals right now"
                  subtitle="Browse the stores around you on the map."
                  style={styles.noDeals}
                />
              )}

              {deals.map((deal) => (
                <DealTicket
                  key={deal.id}
                  productImage={deal.imageUrl ? { uri: deal.imageUrl } : undefined}
                  storeName={deal.storeName}
                  title={deal.title}
                  details={deal.details}
                  price={deal.priceText}
                  onPress={dealOpener(deal)}
                  isAdded={listedAs(deal) !== undefined}
                  onAdd={() => toggleDeal(deal)}
                />
              ))}
            </>
          )}

          {(dynamicFlyers.length > 0 || deals.length > 0) && (
            <View style={styles.priceNote}>
              <Icon name="info" size={iconSizes.inline} color={colors.textMutedDark} />
              <Text style={[styles.priceNoteText, fonts.regular]}>
                Prices in CAD and can change. Check in store before you buy.
              </Text>
            </View>
          )}
        </View>
      </ScreenWrapper>
    </View>
  );
};

// Grow small targets to 44pt.
const CHIP_SLOP = { top: 10, bottom: 10, left: 4, right: 4 };
const LINK_SLOP = { top: 14, bottom: 14, left: 10, right: 10 };
/** Space around the heart, filled when it is on. */
const FAVORITES_ICON_INSET = 6;
const LOCATION_SLOP = { top: 14, bottom: 14, left: 8, right: 4 };

const useStyles = createThemedStyles((colors) => ({
  outerContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screenWrapper: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: GUTTER,
  },
  header: {
    paddingHorizontal: GUTTER,
  },
  headerLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderLight,
  },
  headerSearch: {
    overflow: 'hidden',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    height: 60,
  },
  headerActions: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationPill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    flexShrink: 1,
    fontSize: 11,
    color: colors.textMutedDark,
  },
  headerButton: {
    width: HEADER_BUTTON_WIDTH,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discoveryRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceWhite,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderButton,
    height: 48,
    paddingHorizontal: 14,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 14,
    color: colors.textMutedDark,
  },
  mapQuickAction: {
    width: 52,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderButton,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  quickActionLabel: {
    fontSize: 10,
    color: colors.primaryDark,
  },
  categoriesSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginHorizontal: -GUTTER,
  },
  // 44pt tall to tap, without making the row taller than its chips.
  favoritesFilter: {
    height: 44,
    marginVertical: -spacing.sm,
    // Puts the heart itself, not the padding around it, on the page margin.
    paddingLeft: GUTTER - FAVORITES_ICON_INSET,
    paddingRight: spacing.xs,
    justifyContent: 'center',
  },
  favoritesIcon: {
    padding: FAVORITES_ICON_INSET,
  },
  categoriesDivider: {
    width: 1,
    height: spacing.xl,
    backgroundColor: colors.textMuted,
  },
  categoriesScroll: {
    flex: 1,
  },
  categoriesContent: {
    paddingLeft: spacing.md,
    paddingRight: GUTTER,
    gap: spacing.sm,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.full,
  },
  categoryBadgeActive: {
    backgroundColor: colors.primary,
  },
  categoryBadgeInactive: {
    backgroundColor: colors.accentLime,
  },
  categoryBadgeText: {
    fontSize: 11,
  },
  categoryBadgeTextActive: {
    color: colors.surfaceWhite,
  },
  categoryBadgeTextInactive: {
    color: colors.textOnLime,
  },
  savingsBanner: {
    backgroundColor: colors.accentLime,
    borderRadius: radii.xl,
    padding: spacing.lg,
    minHeight: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 18,
  },
  bannerPercentText: {
    fontSize: 52,
    color: colors.textOnLime,
  },
  // With large text the copy goes under the number instead of being squeezed beside it.
  savingsBannerStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  // Sized by its text: a flex basis of 0 can collapse it inside a column of automatic height.
  bannerCopyStacked: {
    flex: 0,
    alignSelf: 'stretch',
  },
  bannerCopy: {
    flex: 1,
    gap: spacing.xs,
  },
  bannerHeadline: {
    fontSize: 16,
    color: colors.textOnLime,
  },
  bannerSubhead: {
    fontSize: 11,
    color: colors.textOnLime,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  // Outside the heading's row, so the tour's highlight starts at the words.
  section: {
    marginTop: 18,
  },
  sectionTitle: {
    fontSize: 18,
    color: colors.primaryDark,
  },
  sectionLink: {
    fontSize: 12,
    color: colors.primary,
  },
  tallCards: {
    marginTop: 30,
  },
  dealsHeading: {
    marginTop: 0,
  },
  noDeals: {
    marginBottom: spacing.lg,
  },
  priceNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing['2xl'],
  },
  priceNoteText: {
    flex: 1,
    fontSize: 10,
    color: colors.textMutedDark,
  },
}));
