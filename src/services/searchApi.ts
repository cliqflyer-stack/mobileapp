import { api } from './http';
import { resolveMediaUri } from './api';

/** The API searches from this many characters, and accepts no more than the maximum. */
export const MIN_SEARCH_LENGTH = 2;
export const MAX_SEARCH_LENGTH = 80;

const CACHE_TTL_MS = 60_000;
const CACHE_SIZE = 20;

interface Brand {
  initial: string;
  logoBg: string;
  logoColor: string;
}

export interface FranchiseHit extends Brand {
  id: string;
  name: string;
}

export interface StoreHit extends Brand {
  id: string;
  merchantId: string;
  merchantName: string;
  name: string;
  address: string;
  city: string;
  province: string;
}

export interface FlyerHit {
  id: string;
  title: string;
  subtitle: string | null;
  merchantName: string;
  imageUrl: string;
}

export interface CatalogProductHit {
  id: string;
  flyerId: string;
  name: string;
  brand: string;
  unit: string | null;
  price: number | null;
  imageUrl: string;
  merchantName: string;
}

export interface CatalogResults {
  franchises: FranchiseHit[];
  stores: StoreHit[];
  flyers: FlyerHit[];
  products: CatalogProductHit[];
}

/** The franchise, or one of its stores, shown on the store screen. */
export interface StoreRef extends Brand {
  merchantId: string;
  storeLocationId?: string;
  title: string;
  subtitle: string;
}

// Kept in memory only. The searches someone submits are remembered separately, in recentSearches.ts.
const cache = new Map<string, { savedAt: number; results: CatalogResults }>();

/** A recent answer for this search, so coming back to it needs no request. */
export function cachedSearch(query: string): CatalogResults | null {
  const entry = cache.get(query.toLowerCase());
  return entry && Date.now() - entry.savedAt < CACHE_TTL_MS ? entry.results : null;
}

export async function searchCatalog(query: string, signal?: AbortSignal): Promise<CatalogResults> {
  const hit = cachedSearch(query);
  if (hit) return hit;

  const body = await api<CatalogResults>('/api/v1/search', {
    method: 'POST',
    body: { query },
    auth: false,
    signal,
  });
  const results: CatalogResults = {
    franchises: body.franchises,
    stores: body.stores,
    flyers: body.flyers.map((f) => ({ ...f, imageUrl: resolveMediaUri(f.imageUrl) })),
    products: body.products.map((p) => ({ ...p, imageUrl: resolveMediaUri(p.imageUrl) })),
  };

  cache.delete(query.toLowerCase());
  cache.set(query.toLowerCase(), { savedAt: Date.now(), results });
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  return results;
}
