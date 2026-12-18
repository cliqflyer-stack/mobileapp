import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { colors, radii, spacing } from '../theme';
import { Button } from '../components/ui/Button';
import { CalloutCard } from '../components/ui/CalloutCard';
import { ScreenWrapper } from '../components/ui/ScreenWrapper';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { InteractiveFlyerCanvas } from '../components/flyer/InteractiveFlyerCanvas';
import { COLLAPSED_VISIBLE_FRACTION, ProductBottomSheet } from '../components/flyer/ProductBottomSheet';
import { favoriteFromFlyer, useFavoriteStores } from '../context/FavoriteStoresContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { useWatchlist } from '../context/WatchlistContext';
import { Product, StoreFlyer } from '../data/flyerData';
import { priceToCents } from '../data/listData';
import { getFlyerById } from '../services/api';

/** How far the floating tab bar reaches into the flyer viewer. */
const TAB_BAR_INSET = 80;
/** ScreenWrapper's space under the viewer. */
const BELOW_VIEWER = 16;

interface StoreFlyerScreenProps {
  onBack: () => void;
  /** Opens the shopping list. */
  onOpenList: () => void;
  /** Watching a price needs an account. The product is the one to come back to. */
  onSignIn: (productId: string) => void;
  flyerId?: string;
  /** Product to zoom to and open once the flyer has loaded, when it has a hotspot on this flyer. */
  focusProductId?: string;
}

export const StoreFlyerScreen: React.FC<StoreFlyerScreenProps> = ({
  onBack,
  onOpenList,
  onSignIn,
  flyerId,
  focusProductId,
}) => {
  /** The hotspot whose details are open. The circles are the shopping list's. */
  const [activeId, setActiveId] = useState<string | null>(null);
  const list = useShoppingList();
  const watches = useWatchlist();
  const [watchBusy, setWatchBusy] = useState(false);
  const favoriteStores = useFavoriteStores();
  /** What has arrived from the API, kept with the id it was asked for. */
  const [loaded, setLoaded] = useState<{
    id: string;
    flyer: StoreFlyer;
    products: Record<string, Product>;
  } | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  const safeArea = useSafeAreaInsets();

  useEffect(() => {
    if (!flyerId) return;
    let isMounted = true;
    getFlyerById(flyerId)
      .then(({ flyer: f, products }) => {
        if (!isMounted) return;
        setLoaded({ id: flyerId, flyer: f, products });
        const focused = focusProductId ? f.hotspots.find((h) => h.productId === focusProductId) : undefined;
        setActiveId(focused?.id ?? null);
      })
      .catch(() => {
        if (isMounted) setFailedId(flyerId);
      });
    return () => {
      isMounted = false;
    };
  }, [flyerId, focusProductId, loadAttempt]);

  const current = loaded && loaded.id === flyerId ? loaded : null;
  const couldNotLoad = !flyerId || (failedId === flyerId && !current);

  // The product sheet covers the bottom of the screen, so the tab bar makes way for it.
  const activeProductId = current?.flyer.hotspots.find((h) => h.id === activeId)?.productId;
  useTabBarOptions({ hidden: Boolean(activeProductId && current?.products[activeProductId]) });

  const retry = () => {
    setFailedId(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const showToast = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // Back to wherever the flyer was opened from: home or a search. The Explore tab goes home.
  const backButton = (
    <TouchableOpacity
      onPress={onBack}
      activeOpacity={0.7}
      style={styles.backButton}
      hitSlop={BACK_SLOP}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <Feather name="arrow-left" size={20} color={colors.primary} />
      <Text style={styles.backLabel}>Back</Text>
    </TouchableOpacity>
  );

  if (!current) {
    return (
      <View style={styles.outerContainer}>
        <ScreenWrapper contentContainerStyle={styles.scrollContent} style={styles.screenWrapper}>
          <View style={styles.topNavRow}>{backButton}</View>
          {couldNotLoad ? (
            <>
              <CalloutCard
                iconName="newspaper-outline"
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

  const { flyer, products } = current;
  const store = favoriteFromFlyer(flyer);
  const isStoreFavorite = favoriteStores.has(flyer.merchantId);
  const productFor = (productId: string): Product | null => products[productId] || null;

  const activeHotspot = flyer.hotspots.find((h) => h.id === activeId);
  const selectedProduct = activeHotspot ? productFor(activeHotspot.productId) : null;
  const focusHotspotId = focusProductId
    ? flyer.hotspots.find((h) => h.productId === focusProductId)?.id
    : undefined;
  const bottomInset = selectedProduct
    ? Math.max(0, windowHeight * COLLAPSED_VISIBLE_FRACTION - safeArea.bottom - BELOW_VIEWER)
    : TAB_BAR_INSET;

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
    if (!watches.signedIn) return onSignIn(product.id);
    setWatchBusy(true);
    const watched = watches.find(product.id);
    await (watched ? watches.unwatch(watched.id) : watches.watch(product.id));
    setWatchBusy(false);
  };

  const listCount = list.items.length;

  return (
    <View style={styles.outerContainer}>
      <ScreenWrapper
        scrollable={false}
        contentContainerStyle={styles.viewerContent}
        style={styles.screenWrapper}
      >
        {/* Top Navigation Bar: Back + Action Icons */}
        <View style={styles.topNavRow}>
          {backButton}

          {/* Right Action Icons (Heart, Search, List with count) */}
          <View style={styles.topActionsRow}>
            {/* Heart Favorite Store */}
            <TouchableOpacity
              onPress={() => store && favoriteStores.toggle(store)}
              activeOpacity={0.7}
              style={styles.iconButton}
              hitSlop={ICON_SLOP}
              accessibilityRole="button"
              accessibilityLabel={
                isStoreFavorite ? `Remove ${flyer.storeName} from favourites` : `Add ${flyer.storeName} to favourites`
              }
              accessibilityState={{ selected: isStoreFavorite }}
            >
              <Ionicons
                name={isStoreFavorite ? 'heart' : 'heart-outline'}
                size={20}
                color={colors.brandRed}
              />
            </TouchableOpacity>

            {/* Search */}
            <TouchableOpacity
              onPress={() => showToast('Search', 'Search flyer items')}
              activeOpacity={0.7}
              style={styles.iconButton}
              accessibilityLabel="Search flyer"
            >
              <Feather name="search" size={20} color={colors.primaryDark} />
            </TouchableOpacity>

            {/* Shopping list with its item count */}
            <TouchableOpacity
              onPress={onOpenList}
              activeOpacity={0.7}
              style={styles.iconButton}
              hitSlop={ICON_SLOP}
              accessibilityRole="button"
              accessibilityLabel={`Shopping list, ${listCount} ${listCount === 1 ? 'item' : 'items'}`}
            >
              <View style={styles.notesIconWrapper}>
                <Feather name="list" size={20} color={colors.primaryDark} />
                {listCount > 0 ? (
                  <View style={styles.notesBadge}>
                    <Text style={styles.notesBadgeText} maxFontSizeMultiplier={1.2}>
                      {listCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* Store Sub-Header */}
        <View style={styles.storeHeaderRow}>
          {/* Store Logo Circle */}
          <View style={[styles.storeLogoCircle, { backgroundColor: flyer.storeLogoBg }]}>
            <Text style={[styles.storeLogoText, { color: flyer.storeLogoColor || '#FFFFFF' }]}>
              {flyer.storeLogoInitial}
            </Text>
          </View>

          {/* Store Meta */}
          <View style={styles.storeMetaColumn}>
            <View style={styles.storeNameRow}>
              <Text style={styles.storeNameText}>{flyer.storeName}</Text>
              <View style={styles.memberBadge}>
                <Text style={styles.memberBadgeText}>{flyer.badgeText}</Text>
              </View>
            </View>
            <Text style={styles.flyerDateText}>{flyer.flyerDate}</Text>
            <Text style={styles.flyerDateText}>Prices in CAD and can change. Check in store.</Text>
          </View>
        </View>

        {/* Interactive Flyer Canvas: fills the rest of the screen */}
        <View style={styles.canvasSection}>
          <InteractiveFlyerCanvas
            key={flyer.id}
            flyerImage={flyer.flyerImage}
            aspectRatio={flyer.flyerAspectRatio}
            hotspots={flyer.hotspots}
            selectedHotspotIds={flyer.hotspots.filter((h) => list.has(h.productId)).map((h) => h.id)}
            onToggleHotspot={toggleHotspot}
            getHotspotLabel={(hotspot) => productFor(hotspot.productId)?.name}
            focusHotspotId={focusHotspotId}
            activeHotspotId={activeId}
            bottomInset={bottomInset}
          />
        </View>
      </ScreenWrapper>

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
    </View>
  );
};

// Grows the back button to 44pt.
const BACK_SLOP = { top: 8, bottom: 8, left: 8, right: 8 };
const ICON_SLOP = { top: 6, bottom: 6, left: 6, right: 6 };

const styles = StyleSheet.create({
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
    paddingVertical: 12,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesIconWrapper: {
    position: 'relative',
  },
  notesBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    backgroundColor: colors.brandRed,
    minWidth: 14,
    height: 14,
    paddingHorizontal: 3,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesBadgeText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
  },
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
  storeNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  storeNameText: {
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
    color: colors.accentLime,
  },
  flyerDateText: {
    fontSize: 11,
    color: colors.textMutedDark,
  },
  canvasSection: {
    flex: 1,
  },
});
