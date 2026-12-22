import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ENV } from '../../config/env';
import { useTheme, type ColorScheme, type Palette } from '../../theme';
import { MIN_SPAN_DEGREES, PlacedStore, StoreMapProps, StoreMapRef } from './types';

/** CARTO has a dark basemap; the OpenStreetMap fallback has only the light one. */
const tilesFor = (scheme: ColorScheme) =>
  ENV.CARTO_BASEMAPS_KEY
    ? {
        url: `https://basemaps.cartocdn.com/rastertiles/${scheme === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(ENV.CARTO_BASEMAPS_KEY)}`,
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      }
    : {
        url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors',
      };

/** Built from DOM nodes with textContent, so a store's name can never be read as HTML. */
function pinElement(store: PlacedStore, selected: boolean, colors: Palette): HTMLElement {
  const pin = document.createElement('div');
  pin.textContent = [store.merchantName, store.distance].filter(Boolean).join(' · ');
  Object.assign(pin.style, {
    display: 'inline-block',
    transform: 'translate(-50%, -100%)',
    whiteSpace: 'nowrap',
    padding: '6px 10px',
    borderRadius: '999px',
    border: `2px solid ${selected ? colors.accentLime : colors.borderLight}`,
    background: selected ? colors.primary : colors.surfaceWhite,
    color: selected ? colors.textInverse : colors.primaryDark,
    font: '700 11px sans-serif',
    boxShadow: '0 3px 8px rgba(0, 0, 0, 0.18)',
  });
  return pin;
}

export const StoreMap = forwardRef<StoreMapRef, StoreMapProps>(function StoreMap(
  { stores, selectedId, userPoint, focus, insets, onSelect, onDeselect },
  ref,
) {
  const { colors, scheme } = useTheme();
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const deselect = useRef(onDeselect);
  deselect.current = onDeselect;
  const covered = useRef(insets);
  covered.current = insets;

  useEffect(() => {
    const created = L.map(node.current!, { zoomControl: false, attributionControl: false, center: [43.65, -79.38], zoom: 10 });
    created.on('click', () => deselect.current());
    layer.current = L.layerGroup().addTo(created);
    map.current = created;
    // Bottom left: the zoom and location buttons are on the right.
    L.control.attribution({ position: 'bottomleft' }).addTo(created);
    // The screen slides in and the store sheet resizes the map; Leaflet must be told.
    const resize = new ResizeObserver(() => created.invalidateSize());
    resize.observe(node.current!);
    return () => {
      resize.disconnect();
      // Leaflet ends a zoom from a timer that remove() leaves running; it then throws on the
      // missing panes. This private flag is what that timer checks first.
      (created as L.Map & { _animatingZoom?: boolean })._animatingZoom = false;
      created.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const created = map.current;
    if (!created) return;
    const tiles = tilesFor(scheme);
    const tileLayer = L.tileLayer(tiles.url, { attribution: tiles.attribution, maxZoom: 19 }).addTo(created);
    return () => {
      tileLayer.remove();
    };
  }, [scheme]);

  // The map credit must stay readable, so it sits above whatever covers the bottom.
  useEffect(() => {
    const corner = node.current?.querySelector<HTMLElement>('.leaflet-bottom');
    if (corner) corner.style.bottom = `${insets.bottom}px`;
    const credit = corner?.querySelector<HTMLElement>('.leaflet-control-attribution');
    if (credit) Object.assign(credit.style, { background: colors.tabBarBg, color: colors.textMutedDark });
    credit?.querySelectorAll('a').forEach((link) => (link.style.color = colors.primary));
  }, [insets.bottom, colors]);

  const focusKey = focus.map((p) => `${p.latitude},${p.longitude}`).join(';');
  useEffect(() => {
    if (focus.length === 0) return;
    const bounds = L.latLngBounds(focus.map((p) => [p.latitude, p.longitude]));
    const centre = bounds.getCenter();
    const half = MIN_SPAN_DEGREES / 2;
    bounds.extend([centre.lat - half, centre.lng - half]).extend([centre.lat + half, centre.lng + half]);
    map.current?.fitBounds(bounds, {
      paddingTopLeft: [32, covered.current.top + 32],
      paddingBottomRight: [32, covered.current.bottom + 32],
    });
    // focusKey stands for focus: a new array with the same points must not move the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey]);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    if (userPoint) {
      L.circleMarker([userPoint.latitude, userPoint.longitude], {
        radius: 7,
        color: colors.surfaceWhite,
        weight: 3,
        fillColor: colors.primary,
        fillOpacity: 1,
      }).addTo(group);
    }
    for (const store of stores) {
      const selected = store.id === selectedId;
      L.marker([store.latitude, store.longitude], {
        icon: L.divIcon({ className: '', html: pinElement(store, selected, colors), iconSize: [0, 0] }),
        zIndexOffset: selected ? 1000 : 0,
        title: `${store.merchantName}, ${store.address}`,
      })
        .on('click', () => onSelect(store.id))
        .addTo(group);
    }
  }, [stores, selectedId, userPoint, onSelect, colors]);

  useImperativeHandle(ref, () => ({
    zoomIn: () => map.current?.zoomIn(),
    zoomOut: () => map.current?.zoomOut(),
    centerOn: ({ latitude, longitude }) => {
      const created = map.current;
      if (!created) return;
      // The store sheet may have just made the map shorter.
      created.invalidateSize({ pan: false });
      const { top, bottom } = covered.current;
      const size = created.getSize();
      const middle = L.point(size.x / 2, top + (size.y - top - bottom) / 2);
      created.panBy(created.latLngToContainerPoint([latitude, longitude]).subtract(middle));
    },
  }));

  // isolation keeps Leaflet's z-indexes below the app's own controls.
  return <div ref={node} style={{ position: 'absolute', inset: 0, isolation: 'isolate' }} />;
});
