import type { DealDetails, DealFilters, DealOffer, DealPage } from '../data/dealData';
import { resolveMediaUri } from './api';
import { api } from './http';

export const DEAL_PAGE_SIZE = 20;
const CACHE_TTL_MS = 60_000;
const CACHE_SIZE = 20;

export interface DealSearch {
  query: string;
  /** City slug from the neighbourhood screen, e.g. `markham-on`. Never coordinates. */
  cityId?: string;
  filters: DealFilters;
  offset?: number;
  limit?: number;
}

// Kept in memory only, so prices and what someone searched for never outlive the app.
const pages = new Map<string, { savedAt: number; page: DealPage }>();

const withImage = <T extends DealOffer>(offer: T): T => ({ ...offer, imageUrl: resolveMediaUri(offer.imageUrl) });

export async function searchOffers(search: DealSearch, signal?: AbortSignal): Promise<DealPage> {
  const { query, cityId, filters, offset = 0, limit = DEAL_PAGE_SIZE } = search;
  const body = {
    query,
    cityId,
    sort: filters.sort,
    ...(filters.onSale ? { onSale: true } : {}),
    ...(filters.merchantIds.length > 0 ? { merchantIds: filters.merchantIds } : {}),
    ...(filters.wholeWords ? { wholeWords: true } : {}),
    ...(filters.range ?? {}),
    ...(filters.firstMerchantIds?.length ? { firstMerchantIds: filters.firstMerchantIds } : {}),
    offset,
    limit,
  };
  const key = JSON.stringify(body).toLowerCase();
  const hit = pages.get(key);
  if (hit && Date.now() - hit.savedAt < CACHE_TTL_MS) return hit.page;

  const data = await api<DealPage>('/api/v1/search/offers', { method: 'POST', body, auth: false, signal });
  const page: DealPage = {
    total: data.total,
    offers: data.offers.map(withImage),
    stores: data.stores,
    nextOffset: data.nextOffset,
  };
  pages.delete(key);
  pages.set(key, { savedAt: Date.now(), page });
  if (pages.size > CACHE_SIZE) pages.delete(pages.keys().next().value as string);
  return page;
}

/** One product on its flyer. Throws an ApiError with status 404 when it is gone. */
export async function getDeal(productId: string, flyerId: string, signal?: AbortSignal): Promise<DealDetails> {
  const { offer } = await api<{ offer: DealDetails }>(
    `/api/v1/offers/${encodeURIComponent(productId)}?flyerId=${encodeURIComponent(flyerId)}`,
    { auth: false, signal },
  );
  return withImage(offer);
}
