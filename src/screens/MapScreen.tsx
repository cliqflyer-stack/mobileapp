import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { StoreDetailPreviewSheet } from '../components/map/StoreDetailPreviewSheet';
import { StoreMap } from '../components/map/StoreMap';
import type { PlacedStore, StoreMapRef } from '../components/map/types';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useTabBarClearance } from '../components/ui/FloatingTabBar';
import { KeyboardSafeView } from '../components/ui/KeyboardSafeView';
import { useTabBarOptions } from '../components/ui/TabBarHost';
import { getDevicePoint, Point } from '../services/location';
import { distanceKm, formatDistance, getMapStores, MapStore } from '../services/mapStores';
import { colors, radii, shadows, spacing } from '../theme';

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

export const MapScreen: React.FC<MapScreenProps> = ({ onBack, cityId, cityName, onChangeCity, onOpenFlyer, initialStoreId }) => {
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

  const count = `${shown.length} ${shown.length === 1 ? 'store' : 'stores'}`;

  return (
    <View style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Feather name="arrow-left" size={20} color={colors.primaryDark} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.titleWrap}
            onPress={onChangeCity}
            accessibilityRole="button"
            accessibilityLabel={cityName ? `Change location, currently ${cityName}` : 'Choose your location'}
          >
            <Text style={styles.title}>Good finds nearby</Text>
            <View style={styles.cityRow}>
              <Text style={styles.city}>{(cityName ?? 'Choose location').toUpperCase()}</Text>
              <Feather name="chevron-down" size={12} color={colors.textMutedDark} />
            </View>
          </TouchableOpacity>
          <BrandLogo height={24} />
        </View>

        <View style={styles.searchBox}>
          <Feather name="search" size={18} color={colors.textMutedDark} />
          <TextInput
            style={styles.searchInput}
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
              <Feather name="x" size={16} color={colors.textMutedDark} />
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
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </SafeAreaView>

      {/* The map gives up room to the keyboard so the card under it stays reachable. */}
      <KeyboardSafeView>
        <View style={styles.canvas}>
          {stores === null ? (
            <View style={styles.centre}>
              {failed ? (
                <>
                  <Text style={styles.centreText}>We couldn&apos;t load stores. Check your connection.</Text>
                  <TouchableOpacity style={styles.pill} onPress={retry} accessibilityRole="button">
                    <Text style={styles.pillText}>Try again</Text>
                  </TouchableOpacity>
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
                onSelect={select}
                onDeselect={deselect}
              />
              <View style={styles.controls}>
                <TouchableOpacity
                  style={styles.control}
                  onPress={() => mapRef.current?.zoomIn()}
                  accessibilityRole="button"
                  accessibilityLabel="Zoom in"
                >
                  <Feather name="plus" size={18} color={colors.primaryDark} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.control}
                  onPress={() => mapRef.current?.zoomOut()}
                  accessibilityRole="button"
                  accessibilityLabel="Zoom out"
                >
                  <Feather name="minus" size={18} color={colors.primaryDark} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.control}
                  onPress={locate}
                  accessibilityRole="button"
                  accessibilityLabel="Show my location"
                >
                  <Ionicons name="locate" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>

        {selected ? (
          <StoreDetailPreviewSheet
            store={selected}
            onClose={deselect}
            onViewFlyer={onOpenFlyer}
            onDirections={directions}
          />
        ) : stores !== null ? (
          <View style={[styles.summary, { paddingBottom: tabBarClearance + spacing.sm }]}>
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>
                {stores.length === 0 ? 'No stores on the map yet' : shown.length === 0 ? 'No stores match' : count}
              </Text>
              <Text style={styles.summarySubtitle}>
                {shown.length > 0 ? 'Tap a store to see its flyer' : 'New stores are added as they join'}
              </Text>
            </View>
            {shown.length > 0 ? (
              <TouchableOpacity
                style={styles.pill}
                onPress={() => {
                  select(shown[0].id);
                  mapRef.current?.centerOn(shown[0]);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.pillText}>{userPoint ? 'Nearest store' : 'Show a store'}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}
      </KeyboardSafeView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.surfaceWhite,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.borderSubtle,
  },
  titleWrap: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: colors.primaryDark },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  city: { fontSize: 10, fontWeight: '700', color: colors.textMutedDark },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.borderSubtle,
  },
  searchInput: { flex: 1, fontSize: 14, color: colors.textDark, paddingVertical: 0 },
  chips: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.borderSubtle,
  },
  chipActive: { backgroundColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  chipTextActive: { color: colors.accentLime },
  canvas: { flex: 1, overflow: 'hidden', backgroundColor: colors.sageContainer },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  centreText: { fontSize: 13, textAlign: 'center', color: colors.textSecondary },
  controls: {
    position: 'absolute',
    right: spacing.lg,
    top: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceWhite,
    ...shadows.card,
  },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    backgroundColor: colors.surfaceWhite,
  },
  summaryText: { flex: 1 },
  summaryTitle: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  summarySubtitle: { fontSize: 12, color: colors.textMutedDark },
  pill: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.primaryTint,
  },
  pillText: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
