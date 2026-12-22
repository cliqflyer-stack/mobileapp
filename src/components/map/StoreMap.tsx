import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { ENV } from '../../config/env';
import { createThemedStyles, radii, spacing, useTheme } from '../../theme';
import type { Point } from '../../services/location';
import { PIN_HEIGHT, StorePin } from './StorePin';
import { MIN_SPAN_DEGREES, PlacedStore, StoreMapProps, StoreMapRef } from './types';

/** An Android build without a key would crash on showing a map. Expo Go brings its own key. */
const MAP_UNAVAILABLE = Platform.OS === 'android' && !ENV.GOOGLE_MAPS_ANDROID_KEY && !isRunningInExpoGo();

function regionFor(points: Point[]): Region | undefined {
  if (points.length === 0) return undefined;
  const lats = points.map((p) => p.latitude);
  const lngs = points.map((p) => p.longitude);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
    latitudeDelta: Math.max((north - south) * 1.4, MIN_SPAN_DEGREES),
    longitudeDelta: Math.max((east - west) * 1.4, MIN_SPAN_DEGREES),
  };
}

const StoreMarker: React.FC<{ store: PlacedStore; selected: boolean; onSelect: (id: string) => void }> = ({
  store,
  selected,
  onSelect,
}) => {
  // Redraw the marker only just after its look changes; tracking all the time is slow on Android.
  const look = `${selected}|${store.distance}|${store.merchantName}`;
  const [drawn, setDrawn] = useState('');
  const tracking = drawn !== look;
  useEffect(() => {
    const timer = setTimeout(() => setDrawn(look), 500);
    return () => clearTimeout(timer);
  }, [look]);

  return (
    <Marker
      coordinate={{ latitude: store.latitude, longitude: store.longitude }}
      anchor={{ x: 0.5, y: 1 }}
      centerOffset={{ x: 0, y: -PIN_HEIGHT / 2 }}
      zIndex={selected ? 2 : 1}
      tracksViewChanges={tracking}
      onPress={() => onSelect(store.id)}
      accessibilityLabel={`${store.merchantName}, ${store.address}`}
    >
      <StorePin store={store} selected={selected} />
    </Marker>
  );
};

/** Apple Maps on iOS, Google Maps on Android. The web build uses StoreMap.web.tsx. */
export const StoreMap = forwardRef<StoreMapRef, StoreMapProps>(function StoreMap(
  { stores, selectedId, userPoint, focus, insets, onSelect, onDeselect },
  ref,
) {
  const styles = useStyles();
  const { scheme } = useTheme();
  const map = useRef<MapView>(null);
  const [initialRegion] = useState(() => regionFor(focus));
  const region = useRef(initialRegion);

  const focusKey = focus.map((p) => `${p.latitude},${p.longitude}`).join(';');
  const framed = useRef(focusKey);
  useEffect(() => {
    if (framed.current === focusKey) return;
    framed.current = focusKey;
    const next = regionFor(focus);
    if (next) map.current?.animateToRegion(next);
  }, [focusKey, focus]);

  const zoom = (factor: number) => {
    const current = region.current;
    if (!current) return;
    map.current?.animateToRegion(
      {
        ...current,
        latitudeDelta: current.latitudeDelta * factor,
        longitudeDelta: current.longitudeDelta * factor,
      },
      250,
    );
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => zoom(0.5),
    zoomOut: () => zoom(2),
    centerOn: ({ latitude, longitude }) => map.current?.animateCamera({ center: { latitude, longitude } }),
  }));

  if (MAP_UNAVAILABLE) {
    return (
      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <Text style={styles.listNote}>The map isn&apos;t available in this version. Choose a store below.</Text>
        {stores.map((store) => (
          <TouchableOpacity
            key={store.id}
            style={styles.row}
            onPress={() => onSelect(store.id)}
            accessibilityRole="button"
            accessibilityLabel={`${store.merchantName}, ${store.address}`}
          >
            <Text style={styles.rowName}>{store.name}</Text>
            <Text style={styles.rowAddress}>{[store.address, store.distance].filter(Boolean).join(' · ')}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  }

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
      userInterfaceStyle={scheme}
      initialRegion={initialRegion}
      mapPadding={{ top: insets.top, right: 0, bottom: insets.bottom, left: spacing.sm }}
      onRegionChangeComplete={(next) => {
        region.current = next;
      }}
      // On iOS a marker press reaches the map too.
      onPress={(event) => {
        if (event.nativeEvent.action !== 'marker-press') onDeselect();
      }}
      showsUserLocation={userPoint !== null}
      showsMyLocationButton={false}
      toolbarEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
    >
      {stores.map((store) => (
        <StoreMarker key={store.id} store={store} selected={store.id === selectedId} onSelect={onSelect} />
      ))}
    </MapView>
  );
});

const useStyles = createThemedStyles((colors) => ({
  list: { padding: spacing.lg, gap: spacing.sm },
  listNote: { fontSize: 12, color: colors.textMutedDark, marginBottom: spacing.xs },
  row: { minHeight: 44, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surfaceWhite },
  rowName: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  rowAddress: { fontSize: 12, color: colors.textMutedDark },
}));
