/** Contract of the deal endpoints. Prices are integer cents. */
import type { NewListItem, OfferStatus } from './listData';

export interface DealOffer {
  productId: string;
  flyerId: string;
  name: string;
  brand: string;
  unit: string | null;
  imageUrl: string;
  /** Null when the flyer shows the product without a price. */
  priceCents: number | null;
  regularPriceCents: number | null;
  currency: string;
  merchantId: string;
  merchantName: string;
  /** Null when the flyer runs at every store of the chain. */
  storeLocationId: string | null;
  city: string | null;
  validTo: string | null;
}

export interface DealDetails extends DealOffer {
  description: string;
  storeName: string | null;
  saveCents: number | null;
  /** Null when the size is not clear enough to divide by. */
  unitPrice: {
    each: { cents: number; label: string } | null;
    measure: { cents: number; label: string };
  } | null;
  offerStatus: OfferStatus;
  compared: number;
  /** True only when another chain was compared and none is cheaper. */
  isLowest: boolean;
}

export type DealSort = 'relevance' | 'price' | 'ending';

/** In cents. Null for an open end. */
export interface PriceRange {
  minCents: number | null;
  maxCents: number | null;
}

export interface DealFilters {
  sort: DealSort;
  onSale: boolean;
  merchantIds: readonly string[];
  /** Only set for the deals of a watched word. */
  range?: PriceRange;
  /** Matches as the watch list does: "ham" does not find "shampoo". */
  wholeWords?: boolean;
  /** Stores shown before the others, whatever the order. */
  firstMerchantIds?: readonly string[];
}

export const NO_FILTERS: DealFilters = { sort: 'relevance', onSale: false, merchantIds: [] };

export const SORT_LABELS: Record<DealSort, string> = {
  relevance: 'Relevance',
  price: 'Lowest price',
  ending: 'Ending soon',
};

/** The order in use, in words. */
export const sortLabel = (filters: DealFilters): string =>
  filters.firstMerchantIds ? 'Favourites first' : SORT_LABELS[filters.sort];

export interface DealStore {
  merchantId: string;
  name: string;
  count: number;
}

export interface DealPage {
  total: number;
  offers: DealOffer[];
  stores: DealStore[];
  nextOffset: number | null;
}

export const offerKey = (offer: Pick<DealOffer, 'flyerId' | 'productId'>) => `${offer.flyerId}:${offer.productId}`;

export const offerAsListItem = (offer: DealOffer): NewListItem => ({
  productId: offer.productId,
  flyerId: offer.flyerId,
  merchantId: offer.merchantId,
  merchantName: offer.merchantName,
  name: offer.name,
  brand: offer.brand,
  unit: offer.unit,
  imageUrl: offer.imageUrl,
  priceCents: offer.priceCents,
  source: 'flyer',
});
