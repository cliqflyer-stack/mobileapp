import React, { useCallback, useMemo, useState, useEffect } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Platform,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackLink, HeaderButton, HeaderListButton } from '../components/ui/AppHeader';
import { HeaderMenu } from '../components/ui/HeaderMenu';
import { Icon } from '../components/ui/Icon';
import { createThemedStyles, flyerSwipeMotion, radii, settings, shadows, spacing, useTheme } from '../theme';
import { Button } from '../components/ui/Button';
import { DiscoverMore } from '../components/flyer/DiscoverMore';
import { FlyerSearchPanel } from '../components/flyer/FlyerSearchPanel';
import { CalloutCard } from '../components/ui/CalloutCard';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { FlyerPager, PAGER_CONTROLS_SPACE } from '../components/flyer/FlyerPager';
import { InteractiveFlyerCanvas } from '../components/flyer/InteractiveFlyerCanvas';
import { COLLAPSED_VISIBLE_FRACTION, ProductBottomSheet } from '../components/flyer/ProductBottomSheet';
import { favoriteFromFlyer, useFavoriteStores } from '../context/FavoriteStoresContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useWatchlist } from '../context/WatchlistContext';
import { Product, StoreFlyer } from '../data/flyerData';
import { FlyerListing, flyerListings } from '../data/flyerSearch';
import { similarityRanking } from '../data/similarFlyers';
import { priceToCents } from '../data/listData';
import { useFlyerSiblings } from '../hooks/useFlyerSiblings';
import { useNearestStore } from '../hooks/useNearestStore';
import { getFlyerById, getFlyers } from '../services/api';
import { shareFlyer } from '../services/shareDeal';

interface StoreFlyerScreenProps {
  onBack: () => void;
  /** Opens the shopping list. */
  onOpenList: () => void;
  /** Searches every store. */
  onSearch: (query: string) => void;
  /** Opens a flyer from "Discover more", to swipe among `listIds`. */
  onOpenFlyer: (flyerId: string, listIds: string[]) => void;
  /** Opens the map on this store. */
  onOpenMap: (storeId: string) => void;
  /** The shopper's city, for the store to show on the map. */
  cityId?: string;
  flyerId?: string;
  /** The flyers of the list this one was opened from, to swipe between. Every current flyer without it. */
  listIds?: readonly string[];
  /** The shopper swiped to another flyer, which `flyerId` should become. */
  onFlyerChange: (flyerId: string) => void;
  /** Product to zoom to and open once the flyer has loaded, when it has a hotspot on this flyer. */
  focusProductId?: string;
}

export const StoreFlyerScreen: React.FC<StoreFlyerScreenProps> = ({
  onBack,
  onOpenList,
  onSearch,
  onOpenFlyer,
  onOpenMap,
  cityId,
  flyerId,
  listIds,
  onFlyerChange,
  focusProductId,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  /** The hotspot whose details are open. The circles are the shopping list's. */
  const [activeId, setActiveId] = useState<string | null>(null);
  const list = useShoppingList();
  const watches = useWatchlist();
  const [watchBusy, setWatchBusy] = useState(false);
  const favoriteStores = useFavoriteStores();
  const nearestStore = useNearestStore(cityId);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const [query, setQuery] = useState('');
  /**
   * The hotspot chosen in this flyer's search, to zoom to. Undefined before any search, when
   * `focusProductId` decides; null while there is nothing to zoom to.
   */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  /** Every current flyer, for "Discover more". */
  const [current, setCurrent] = useState<StoreFlyer[]>([]);
  const similarTo = useMemo(() => similarityRanking(current), [current]);
  const siblings = useFlyerSiblings(flyerId, listIds);
  /** What has arrived from the API, by flyer. */
  const [loaded, setLoaded] = useState<
    Readonly<Record<string, { flyer: StoreFlyer; products: Record<string, Product> }>>
  >({});
  const [failedId, setFailedId] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  const safeArea = useSafeAreaInsets();

  useEffect(() => {
    if (!flyerId) return;
    let isMounted = true;
    getFlyerById(flyerId)
      .then((result) => {
        if (!isMounted) return;
        setLoaded((all) => ({ ...all, [flyerId]: result }));
        const focused = focusProductId
          ? result.flyer.hotspots.find((h) => h.productId === focusProductId)
          : undefined;
        if (focused) setActiveId(focused.id);
      })
      .catch(() => {
        if (isMounted) setFailedId(flyerId);
      });
    return () => {
      isMounted = false;
    };
  }, [flyerId, focusProductId, loadAttempt]);

  // An extra: without the list there is simply nothing under the flyer.
  useEffect(() => {
    let isMounted = true;
    const show = (flyers: StoreFlyer[]) => isMounted && setCurrent(flyers);
    getFlyers(show).then(show).catch(() => undefined);
    return () => {
      isMounted = false;
    };
  }, []);

  // The flyers on either side, so their products are ready when the shopper swipes to them.
  const at = siblings.findIndex((f) => f.id === flyerId);
  const previousId = siblings[at - 1]?.id;
  const nextId = at >= 0 ? siblings[at + 1]?.id : undefined;
  useEffect(() => {
    let isMounted = true;
    for (const id of [nextId, previousId]) {
      if (!id) continue;
      getFlyerById(id)
        .then((result) => isMounted && setLoaded((all) => ({ ...all, [id]: result })))
        // Asked for again, with an error to show, once it is the current flyer.
        .catch(() => undefined);
    }
    return () => {
      isMounted = false;
    };
  }, [previousId, nextId]);

  // The store's name fades over to the next one's. Not an `entering` animation: on web that takes
  // the row out of the layout, and the flyer covers it.
  const headerOpacity = useSharedValue<number>(1);
  const headerStyle = useAnimatedStyle(() => ({ opacity: headerOpacity.get() }));

  const detail = flyerId ? loaded[flyerId] : undefined;
  // The list knows the picture and the store, enough to show while the products load.
  const flyer = detail?.flyer ?? siblings[at];
  const productsFailed = failedId === flyerId && !detail;

  // The flyer gets the whole screen; Back leads out.
  useTabBarOptions({ hidden: true });

  const retry = () => {
    setFailedId(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  // Back to wherever the flyer was opened from: home or a search. The Explore tab goes home.
  const backButton = <BackLink onPress={onBack} label="Back" />;

  if (!flyer) {
    return (
      <View style={styles.outerContainer}>
        <ScreenWrapper contentContainerStyle={styles.scrollContent} style={styles.screenWrapper}>
          <View style={styles.topNavRow}>{backButton}</View>
          {!flyerId || productsFailed ? (
            <>
              <CalloutCard
                iconName="newspaper"
                title="This flyer isn't available"
                subtitle="It may have ended, or the connection dropped."
              />
              {flyerId ? <Button label="Try again" variant="secondary" onPress={retry} /> : null}
            </>
          ) : (
            <ActivityIndicator
              size="large"
              color={colors.primary}
              style={styles.loading}
              accessibilityLabel="Loading flyer"
            />
          )}
        </ScreenWrapper>
      </View>
    );
  }

  const products = detail?.products ?? {};
  const store = favoriteFromFlyer(flyer);
  const isStoreFavorite = favoriteStores.has(flyer.merchantId);
  const productFor = (productId: string): Product | null => products[productId] || null;

  const activeHotspot = flyer.hotspots.find((h) => h.id === activeId);
  const selectedProduct = activeHotspot ? productFor(activeHotspot.productId) : null;
  const linkedHotspotId = focusProductId
    ? flyer.hotspots.find((h) => h.productId === focusProductId)?.id
    : undefined;
  const focusHotspotId = picked === undefined ? linkedHotspotId : (picked ?? undefined);
  const pages = at >= 0 ? siblings : [flyer];
  // Without the sheet, the flyer runs to the screen's edge and its end scrolls clear of the home
  // indicator and the dots.
  const restingInset = safeArea.bottom + spacing.lg + (pages.length > 1 ? PAGER_CONTROLS_SPACE : 0);
  const bottomInset = selectedProduct ? windowHeight * COLLAPSED_VISIBLE_FRACTION : restingInset;

  const changeFlyer = (id: string) => {
    setActiveId(null);
    setPicked(undefined);
    setQuery('');
    headerOpacity.set(flyerSwipeMotion.headerDim);
    headerOpacity.set(withTiming(1, { duration: flyerSwipeMotion.headerFade }));
    onFlyerChange(id);
    const name = pages.find((f) => f.id === id)?.storeName;
    if (name) AccessibilityInfo.announceForAccessibility(`${name} flyer`);
  };

  const addToList = (product: Product) =>
    list.add({
      productId: product.id,
      flyerId: flyer.id,
      merchantId: flyer.merchantId,
      merchantName: flyer.storeName,
      name: product.name,
      brand: product.brand,
      unit: product.unit ?? null,
      imageUrl: (product.image as { uri?: string }).uri ?? '',
      priceCents: priceToCents(product.offerPrice ?? product.regularPrice),
      source: 'flyer',
    });

  /** A tap on a product or its ring: put it on the list and open its details, or take it off. */
  const toggleHotspot = (id: string) => {
    const product = productFor(flyer.hotspots.find((h) => h.id === id)?.productId ?? '');
    if (!product) return;
    if (list.has(product.id)) {
      list.remove(product.id);
      if (activeId === id) setActiveId(null);
    } else if (addToList(product)) {
      setActiveId(id);
    }
  };

  const toggleWatch = async (product: Product) => {
    setWatchBusy(true);
    const watched = watches.find(product.id);
    await (watched ? watches.unwatch(watched.id) : watches.watch(product.id));
    setWatchBusy(false);
  };

  const listCount = list.items.length;

  const openSearch = () => {
    setActiveId(null);
    setPicked(null);
    setSearchOpen(true);
  };

  /** Back to the flyer, zoomed in on the product with its details open. */
  const showOnFlyer = ({ hotspotId }: FlyerListing) => {
    setSearchOpen(false);
    setPicked(hotspotId);
    setActiveId(hotspotId);
  };

  const discoverMore = (page: StoreFlyer) => {
    const similar = similarTo(page);
    if (similar.length === 0) return null;
    // Swiping from the one opened leads back to this flyer too.
    const listIds = [page.id, ...similar.map((f) => f.id)];
    return (
      <DiscoverMore
        flyers={similar}
        favorites={new Set(similar.filter((f) => favoriteStores.has(f.merchantId)).map((f) => f.id))}
        onToggleFavorite={(id) => {
          const other = similar.find((f) => f.id === id);
          const otherStore = other && favoriteFromFlyer(other);
          if (otherStore) favoriteStores.toggle(otherStore);
        }}
        onFlyerPress={(id) => onOpenFlyer(id, listIds)}
      />
    );
  };

  const findStores = () => {
    const place = nearestStore(
      { merchantId: flyer.merchantId, storeLocationId: flyer.storeLocationId ?? null },
      { beyondCity: true },
    );
    if (place) {
      onOpenMap(place.store.id);
      return;
    }
    const message = `We couldn't find a ${flyer.storeName} location on the map.`;
    if (Platform.OS === 'web') window.alert(message);
    else Alert.alert('Nearby stores', message);
  };

  return (
    <View style={styles.outerContainer}>
      {/* Hidden from screen readers while the search covers it. */}
      <View style={styles.screenWrapper} aria-hidden={searchOpen}>
        <ScreenWrapper
          scrollable={false}
          fullBleedBottom
          contentContainerStyle={styles.viewerContent}
          style={styles.screenWrapper}
        >
          {/* Top Navigation Bar: Back + Action Icons */}
          <View style={styles.topNavRow}>
            {backButton}

            <View style={styles.topActionsRow}>
              <HeaderButton icon="search" onPress={openSearch} accessibilityLabel="Search this flyer" />
              <HeaderListButton count={listCount} onPress={onOpenList} />
              <HeaderButton
                icon="menu"
                onPress={() => setMenuOpen(true)}
                accessibilityLabel="Flyer menu"
                expanded={menuOpen}
                edge="right"
              />
            </View>
          </View>

          {/* Store Sub-Header */}
          <Animated.View
            style={[styles.storeHeaderRow, headerStyle]}
          >
            {/* Store Logo Circle */}
            <View style={[styles.storeLogoCircle, { backgroundColor: flyer.storeLogoBg }]}>
              <Text style={[styles.storeLogoText, { color: flyer.storeLogoColor || '#FFFFFF' }]}>
                {flyer.storeLogoInitial}
              </Text>
            </View>

            {/* Store Meta */}
            <View style={styles.storeMetaColumn}>
              <View style={styles.storeNameRow}>
                <Text style={styles.storeNameText} numberOfLines={1}>{flyer.storeName}</Text>
                <View style={styles.memberBadge}>
                  <Text style={styles.memberBadgeText}>{flyer.badgeText}</Text>
                </View>
              </View>
              <Text style={styles.flyerDateText}>{flyer.flyerDate}</Text>
              <Text style={styles.flyerDateText}>Prices in CAD and can change. Check in store.</Text>
            </View>

            <TouchableOpacity
              onPress={() => store && favoriteStores.toggle(store)}
              activeOpacity={0.7}
              style={[styles.iconButton, styles.favourite]}
              accessibilityRole="button"
              accessibilityLabel={
                isStoreFavorite ? `Remove ${flyer.storeName} from favourites` : `Add ${flyer.storeName} to favourites`
              }
              accessibilityState={{ selected: isStoreFavorite }}
            >
              <Icon
                name="heart"
                filled={isStoreFavorite}
                color={isStoreFavorite ? colors.favourite : colors.primaryDark}
              />
            </TouchableOpacity>
          </Animated.View>

          {/* The flyer, with its neighbours beside it: fills the rest of the screen */}
          <View style={styles.canvasSection}>
            <FlyerPager
              flyers={pages}
              currentId={flyer.id}
              onChange={changeFlyer}
              controlsHidden={selectedProduct !== null}
              renderPage={(page, active, swipe) => {
                const { hotspots } = loaded[page.id]?.flyer ?? page;
                return (
                  <InteractiveFlyerCanvas
                    flyerImage={page.flyerImage}
                    aspectRatio={page.flyerAspectRatio}
                    hotspots={hotspots}
                    selectedHotspotIds={hotspots.filter((h) => list.has(h.productId)).map((h) => h.id)}
                    onToggleHotspot={toggleHotspot}
                    getHotspotLabel={(hotspot) => loaded[page.id]?.products[hotspot.productId]?.name}
                    focusHotspotId={active ? focusHotspotId : undefined}
                    activeHotspotId={active ? activeId : null}
                    bottomInset={active ? bottomInset : restingInset}
                    active={active}
                    swipe={swipe}
                    footer={discoverMore(page)}
                  />
                );
              }}
            />
            {productsFailed ? (
              <View style={styles.productsFailed}>
                <Text style={styles.productsFailedText}>We couldn&apos;t load this flyer&apos;s products.</Text>
                <Button label="Try again" variant="secondary" onPress={retry} />
              </View>
            ) : null}
          </View>
        </ScreenWrapper>
      </View>

      {/* Product Detail Bottom Sheet */}
      <ProductBottomSheet
        product={selectedProduct}
        legal={{ privacyPolicyUrl: flyer.privacyPolicyUrl, termsUrl: flyer.termsUrl }}
        onClose={() => setActiveId(null)}
        inList={Boolean(selectedProduct && list.has(selectedProduct.id))}
        onToggleList={(product) => (list.has(product.id) ? list.remove(product.id) : addToList(product))}
        watched={Boolean(selectedProduct && watches.find(selectedProduct.id))}
        watchBusy={watchBusy}
        onToggleWatch={(product) => void toggleWatch(product)}
      />

      {searchOpen ? (
        <FlyerSearchPanel
          storeName={flyer.storeName}
          listings={detail ? flyerListings(detail.flyer.hotspots, detail.products) : null}
          failed={productsFailed}
          onRetry={retry}
          query={query}
          onQueryChange={setQuery}
          onPick={showOnFlyer}
          onClose={closeSearch}
          onSearchAll={onSearch}
        />
      ) : null}

      {menuOpen ? (
        <HeaderMenu
          top={safeArea.top + NAV_ROW_BOTTOM}
          onClose={closeMenu}
          items={[
            { icon: 'share', label: 'Share this flyer', onPress: () => void shareFlyer(flyer.id, flyer.storeName) },
            { icon: 'map-pin', label: 'Find nearby stores', onPress: findStores },
          ]}
        />
      ) : null}
    </View>
  );
};

/** From the safe area to the end of the top row: the page's top padding, then the row and its own. */
const NAV_ROW_BOTTOM = spacing.xs + spacing.xs + settings.touch + spacing.xs;

const useStyles = createThemedStyles((colors) => ({
  outerContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  screenWrapper: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 40,
  },
  // The viewer fills the screen, so the content has no space of its own below it.
  viewerContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: 0,
  },
  loading: {
    marginTop: spacing['5xl'],
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Lines the heart, not its touch area, up with the page margin.
  favourite: { marginRight: -spacing.md },
  storeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
    marginBottom: 16,
  },
  storeLogoCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeLogoText: {
    fontSize: 16,
    fontWeight: '800',
  },
  storeMetaColumn: {
    flex: 1,
    gap: 2,
  },
  // One line for every store, so the flyers do not jump up and down while swiping.
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: spacing.sm,
  },
  storeNameText: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  memberBadge: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.full,
  },
  memberBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.accentOnFill,
  },
  flyerDateText: {
    fontSize: 11,
    color: colors.textMutedDark,
  },
  // Edge to edge: cancels viewerContent's side padding, which the header rows keep.
  canvasSection: {
    flex: 1,
    marginHorizontal: -spacing.lg,
  },
  productsFailed: {
    position: 'absolute',
    top: spacing['5xl'],
    left: spacing.lg,
    right: spacing.lg,
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.background,
    ...shadows.card,
  },
  productsFailedText: {
    fontSize: settings.type.body,
    textAlign: 'center',
    color: colors.primaryDark,
  },
}));
