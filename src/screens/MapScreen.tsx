import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/ui/Button';
import { Icon, type IconName } from '../components/ui/Icon';
import { MapHeaderFade } from '../components/map/MapHeaderFade';
import { StoreDetailPreviewSheet } from '../components/map/StoreDetailPreviewSheet';
import { StoreMap } from '../components/map/StoreMap';
import type { PlacedStore, StoreMapRef } from '../components/map/types';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { KeyboardSafeView } from '../components/ui/KeyboardSafeView';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { useInterFonts } from '../hooks/useInterFonts';
import { getDevicePoint, Point } from '../services/location';
import { distanceKm, formatDistance, getMapStores, MapStore } from '../services/mapStores';
import { createThemedStyles, iconSizes, mapSizes, radii, shadows, spacing, useTheme } from '../theme';

interface MapScreenProps {
  onBack: () => void;
  cityId?: string;
  cityName?: string;
  onChangeCity: () => void;
  onOpenFlyer: (flyerId: string) => void;
  /** The store to open on, when the shopper came here for one. */
  initialStoreId?: string;
}

const ALL = 'All stores';
const NEARBY = 'Within 5 km';
const NEARBY_KM = 5;
/** With no chosen city, stores this close to the shopper are framed together with them. */
const FRAME_KM = 50;
/** A feed category, not a kind of store. */
const NOT_A_STORE_TYPE = 'For you';

function notify(title: string, message: string, openSettings = false) {
  if (Platform.OS === 'web') {
    window.alert(message);
    return;
  }
  Alert.alert(
    title,
    message,
    openSettings ? [{ text: 'Not now' }, { text: 'Open Settings', onPress: () => void Linking.openSettings() }] : undefined,
  );
}

/** A round white button over the map. */
const MapControl: React.FC<{ icon: IconName; label: string; onPress: () => void }> = ({ icon, label, onPress }) => {
  const styles = useStyles();
  return (
    <TouchableOpacity
      style={styles.round}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Icon name={icon} />
    </TouchableOpacity>
  );
};

export const MapScreen: React.FC<MapScreenProps> = ({ onBack, cityId, cityName, onChangeCity, onOpenFlyer, initialStoreId }) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [stores, setStores] = useState<MapStore[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Held in memory while the map is open, never saved or sent anywhere. */
  const [userPoint, setUserPoint] = useState<Point | null>(null);
  const [filter, setFilter] = useState(ALL);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialStoreId ?? null);
  const mapRef = useRef<StoreMapRef>(null);
  const tabBarClearance = useTabBarClearance();
  const fonts = useInterFonts();
  // Close estimates until the first layout reports the real heights.
  const safeTop = useSafeAreaInsets().top;
  const [headerHeight, setHeaderHeight] = useState(
    safeTop + spacing.xs + mapSizes.touch * 2 + mapSizes.headerGap + mapSizes.fieldHeight + spacing.lg,
  );
  const [cardHeight, setCardHeight] = useState<number>(mapSizes.cardHeight);
  const [sheetHeight, setSheetHeight] = useState<number>(mapSizes.sheetHeight);

  useEffect(() => {
    let active = true;
    const show = (list: MapStore[]) => {
      if (active) setStores(list);
    };
    getMapStores(show)
      .then(show)
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  // Use the location only if it is already allowed; the prompt comes from the locate button.
  useEffect(() => {
    let active = true;
    getDevicePoint({ ask: false })
      .then((result) => {
        if (active && result.status === 'ok') setUserPoint(result.point);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const placed: PlacedStore[] = useMemo(() => {
    const list = (stores ?? []).map((store) => ({
      store,
      km: userPoint ? distanceKm(userPoint, store) : null,
    }));
    if (userPoint) list.sort((a, b) => a.km! - b.km!);
    return list.map(({ store, km }) => ({ ...store, distance: km === null ? null : formatDistance(km) }));
  }, [stores, userPoint]);

  const types = useMemo(
    () => [...new Set(placed.map((s) => s.category))].filter((c): c is string => !!c && c !== NOT_A_STORE_TYPE),
    [placed],
  );
  const filters = [ALL, ...types, ...(userPoint ? [NEARBY] : [])];

  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return placed.filter((store) => {
      if (words && !`${store.merchantName} ${store.name} ${store.address}`.toLowerCase().includes(words)) return false;
      if (filter === ALL) return true;
      if (filter === NEARBY) return userPoint !== null && distanceKm(userPoint, store) <= NEARBY_KM;
      return store.category === filter;
    });
  }, [placed, query, filter, userPoint]);

  // The chosen city's stores; failing that, the shopper's surroundings; failing that, every store.
  const focus: Point[] = useMemo(() => {
    const all = stores ?? [];
    const asked = all.filter((s) => s.id === initialStoreId);
    if (asked.length > 0) return asked;
    const inCity = all.filter((s) => s.cityId === cityId);
    if (inCity.length > 0) return inCity;
    if (userPoint) {
      const near = all.filter((s) => distanceKm(userPoint, s) <= FRAME_KM);
      if (near.length > 0) return [userPoint, ...near];
    }
    return all;
  }, [stores, cityId, userPoint, initialStoreId]);

  const selected = shown.find((s) => s.id === selectedId) ?? null;
  // The store sheet takes the bottom of the screen, so the tab bar steps aside for it.
  useTabBarOptions({ hidden: selected !== null });

  const select = useCallback((id: string) => setSelectedId(id), []);
  const deselect = useCallback(() => setSelectedId(null), []);

  // The sheet covers the bottom of the map, so the chosen store moves to the middle of what is left.
  const { latitude, longitude } = selected ?? {};
  useEffect(() => {
    if (latitude === undefined || longitude === undefined) return;
    mapRef.current?.centerOn({ latitude, longitude });
  }, [latitude, longitude, sheetHeight]);

  const locate = async () => {
    const result = await getDevicePoint({ ask: true }).catch(() => ({ status: 'unavailable' as const }));
    if (result.status === 'ok') {
      setUserPoint(result.point);
      setSelectedId(null);
      mapRef.current?.centerOn(result.point);
    } else if (result.status === 'denied') {
      notify('Location is off', 'Allow location for Swippe to see stores near you.', !result.canAskAgain);
    } else {
      notify('Location unavailable', "We couldn't get your location. Try again in a moment.");
    }
  };

  const directions = (store: PlacedStore) => {
    const destination = `${store.latitude},${store.longitude}`;
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?daddr=${destination}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    Linking.openURL(url).catch(() => notify('Directions', `We couldn't open maps. The address is ${store.address}.`));
  };

  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };

  const title =
    stores?.length === 0
      ? 'No stores on the map yet'
      : shown.length === 0
        ? 'No stores match'
        : `${shown.length} ${shown.length === 1 ? 'store' : 'stores'} ${filter === NEARBY ? 'around you' : 'on the map'}`;

  // What the map has to keep clear of.
  const covered = {
    top: headerHeight,
    bottom: selected ? sheetHeight : tabBarClearance + spacing.md + cardHeight + spacing.sm,
  };

  return (
    <View style={styles.screen}>
      {/* The map gives up room to the keyboard so the card over it stays reachable. */}
      <KeyboardSafeView>
        {/* The still view that the store sheet's swipe is measured against. */}
        <GestureHandlerRootView style={styles.canvas}>
          {stores === null ? (
            <View style={[styles.centre, { paddingTop: headerHeight }]}>
              {failed ? (
                <>
                  <Text style={[styles.centreText, fonts.regular]}>
                    We couldn&apos;t load stores. Check your connection.
                  </Text>
                  <Button label="Try again" variant="secondary" onPress={retry} />
                </>
              ) : (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading stores" />
              )}
            </View>
          ) : (
            <>
              <StoreMap
                ref={mapRef}
                stores={shown}
                selectedId={selectedId}
                userPoint={userPoint}
                focus={focus}
                insets={covered}
                onSelect={select}
                onDeselect={deselect}
              />
              <View style={[styles.controls, { bottom: covered.bottom + spacing.sm }]}>
                {selected ? null : (
                  <>
                    <MapControl icon="plus" label="Zoom in" onPress={() => mapRef.current?.zoomIn()} />
                    <MapControl icon="minus" label="Zoom out" onPress={() => mapRef.current?.zoomOut()} />
                  </>
                )}
                <MapControl icon="locate-fixed" label="Show my location" onPress={() => void locate()} />
              </View>
              {selected ? null : (
                <View
                  style={[styles.card, { bottom: tabBarClearance + spacing.md }]}
                  onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
                >
                  <View style={styles.cardRow}>
                    <Icon name="store" size={iconSizes.control} />
                    <Text style={[styles.cardTitle, fonts.bold]}>{title}</Text>
                    {shown.length > 0 ? (
                      <TouchableOpacity
                        style={styles.cardAction}
                        onPress={() => select(shown[0].id)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={userPoint ? 'Nearest store' : 'Show a store'}
                      >
                        <Icon name="map-pin" size={iconSizes.compact} color={colors.primary} />
                        <Text style={[styles.cardActionText, fonts.semiBold]}>
                          {userPoint ? 'Nearest store' : 'Show a store'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <Text style={[styles.cardHint, fonts.regular]}>
                    {shown.length > 0
                      ? 'Tap a store to peek at its flyer & deals.'
                      : stores.length === 0
                        ? 'New stores are added as they join.'
                        : 'Try another name or filter.'}
                  </Text>
                </View>
              )}
            </>
          )}
          {selected ? (
            <StoreDetailPreviewSheet
              store={selected}
              onClose={deselect}
              onHeight={setSheetHeight}
              onViewFlyer={onOpenFlyer}
              onDirections={directions}
            />
          ) : null}
        </GestureHandlerRootView>
      </KeyboardSafeView>

      {/* After the map, so it is drawn over it; touches between its controls reach the map. */}
      <SafeAreaView
        edges={['top']}
        style={styles.header}
        pointerEvents="box-none"
        onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}
      >
        <MapHeaderFade />
        <View style={styles.headerRow} pointerEvents="box-none">
          <MapControl icon="chevron-left" label="Back" onPress={onBack} />
          <TouchableOpacity
            style={styles.titleWrap}
            onPress={onChangeCity}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={cityName ? `Change location, currently ${cityName}` : 'Choose your location'}
          >
            <Text style={[styles.title, fonts.bold]} numberOfLines={1} adjustsFontSizeToFit>
              Good finds nearby
            </Text>
            <View style={styles.cityRow}>
              <Text style={[styles.city, fonts.semiBold]} numberOfLines={1}>
                {(cityName ?? 'Choose location').toUpperCase()}
              </Text>
              <Icon name="chevron-down" size={iconSizes.inline} color={colors.primary} />
            </View>
          </TouchableOpacity>
          <BrandLogo height={mapSizes.logo} />
        </View>

        <View style={styles.searchBox}>
          <Icon name="search" size={iconSizes.control} />
          <TextInput
            style={[styles.searchInput, fonts.regular]}
            placeholder="Search stores"
            placeholderTextColor={colors.textMutedDark}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel="Search stores on the map"
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => setQuery('')}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Icon name="x" size={iconSizes.small} color={colors.textMutedDark} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {filters.map((name) => {
            const active = name === filter;
            return (
              <TouchableOpacity
                key={name}
                onPress={() => setFilter(name)}
                activeOpacity={0.7}
                style={styles.chipTouch}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: active }}
              >
                <View style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, fonts.semiBold, active && styles.chipTextActive]}>{name}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: mapSizes.gutter,
    paddingTop: spacing.xs,
  },
  round: {
    width: mapSizes.touch,
    height: mapSizes.touch,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  titleWrap: { flex: 1, minHeight: mapSizes.touch, justifyContent: 'center' },
  title: { fontSize: mapSizes.type.title, letterSpacing: -0.5, color: colors.primaryDark },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  city: { flexShrink: 1, fontSize: mapSizes.type.small, color: colors.primary },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: mapSizes.fieldHeight,
    marginTop: mapSizes.headerGap,
    marginHorizontal: mapSizes.gutter,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  searchInput: { flex: 1, fontSize: mapSizes.type.field, color: colors.textDark, paddingVertical: 0 },
  // The pills are 32pt high in a 44pt touch area; the rest of the 14pt gap is this padding.
  chips: { paddingHorizontal: mapSizes.gutter, paddingVertical: spacing.sm, gap: spacing.sm },
  chipTouch: { minHeight: mapSizes.touch, justifyContent: 'center' },
  chip: {
    minHeight: mapSizes.chipHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceWhite,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: mapSizes.type.small, color: colors.primaryDark },
  chipTextActive: { color: colors.textInverse },
  canvas: { flex: 1, overflow: 'hidden', backgroundColor: colors.sageContainer },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  centreText: { fontSize: mapSizes.type.field, textAlign: 'center', color: colors.textSecondary },
  controls: { position: 'absolute', right: mapSizes.gutter, gap: mapSizes.controlGap },
  card: {
    position: 'absolute',
    left: mapSizes.gutter,
    right: mapSizes.gutter,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    borderRadius: mapSizes.cardRadius,
    backgroundColor: colors.background,
    ...shadows.card,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: mapSizes.touch },
  cardTitle: { flex: 1, fontSize: mapSizes.type.card, color: colors.primaryDark },
  cardAction: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: mapSizes.touch },
  cardActionText: { fontSize: mapSizes.type.small, color: colors.primary },
  cardHint: { fontSize: mapSizes.type.body, color: colors.textSecondary },
}));
