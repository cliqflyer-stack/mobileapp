import { resolveMediaUri } from './api';
import { cachedJson } from './cache';
import type { Point } from './location';

export interface MapStore extends Point {
  id: string;
  merchantId: string;
  merchantName: string;
  initial: string;
  logoBg: string;
  logoColor: string;
  category: string | null;
  name: string;
  address: string;
  city: string;
  province: string;
  postalCode: string | null;
  phone: string | null;
  cityId: string;
  /** The store's current flyer. The API decides what is current. */
  flyer: {
    id: string;
    title: string;
    subtitle: string | null;
    imageUrl: string;
    validTo: string | null;
    dealCount: number;
  } | null;
}

const TTL_MS = 5 * 60 * 1000;
/** The API's largest page. Page or filter by city once there are more stores than this. */
const PATH = '/api/v1/locations/stores?limit=500';

function toStores(data: { stores: MapStore[] }): MapStore[] {
  return data.stores.map((store) => ({
    ...store,
    flyer: store.flyer ? { ...store.flyer, imageUrl: resolveMediaUri(store.flyer.imageUrl) } : null,
  }));
}

/** Stores to show on the map. Throws when unreachable and nothing is cached. */
export async function getMapStores(onRefresh?: (stores: MapStore[]) => void): Promise<MapStore[]> {
  const data = await cachedJson<{ stores: MapStore[] }>('map-stores', PATH, {
    ttlMs: TTL_MS,
    onRevalidate: onRefresh ? (fresh) => onRefresh(toStores(fresh)) : undefined,
  });
  return toStores(data);
}

export function distanceKm(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round(km * 100) * 10)} m`;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}
