/**
 * Contract of POST /api/v1/ai/search (api/src/services/ai-search/search.ts). Prices are integer
 * cents with a currency code; the server decides what is current and which offer is lowest.
 */
export interface AiOffer {
  merchantId: string;
  merchantName: string;
  storeName: string | null;
  city: string | null;
  distanceKm: number | null;
  priceCents: number | null;
  flyerId: string;
  flyerTitle: string;
  validFrom: string | null;
  validTo: string | null;
}

/** A further product that fits an item, listed under the best match. */
export interface AiProductOption {
  product: AiProductMatch['product'];
  priceCents: number | null;
  regularPriceCents: number | null;
  offer: AiOffer;
}

export interface AiProductMatch {
  itemId: string;
  label: string;
  product: { id: string; name: string; brand: string; unit: string; imageUrl: string };
  priceCents: number | null;
  regularPriceCents: number | null;
  currency: string;
  best: AiOffer;
  alternatives: AiOffer[];
  /** Stores compared, the best one included. */
  compared: number;
  isLowest: boolean;
  /** Other products that fit the item. Missing from older servers and the offline fallback. */
  others?: AiProductOption[];
}

/** An option in the shape of a match, so it gets the same card. */
export function optionAsMatch(match: AiProductMatch, option: AiProductOption): AiProductMatch {
  return {
    itemId: match.itemId,
    label: match.label,
    product: option.product,
    priceCents: option.priceCents,
    regularPriceCents: option.regularPriceCents,
    currency: match.currency,
    best: option.offer,
    alternatives: [],
    compared: 1,
    isLowest: false,
  };
}

export interface AiBasket {
  itemCount: number;
  storesCount: number;
  totalCents: number;
  currency: string;
  items: { itemId: string; name: string; merchantName: string; priceCents: number }[];
}

export interface AiSearchResponse {
  query: string;
  status: 'ok' | 'partial' | 'none' | 'no_items';
  engine: 'ai' | 'rules';
  items: { id: string; label: string }[];
  assistantTitle: string;
  assistantSummary: string;
  disclaimer: string;
  matches: AiProductMatch[];
  notFound: { itemId: string; label: string }[];
  basket: AiBasket | null;
  shopOnlyAt: { merchantId: string; name: string } | null;
  /** The request as a whole found nothing; these match single words in it. */
  matchedBy?: 'keywords';
  /** Set by the app, not the API: smart search failed and these came from readable flyers. */
  offline?: boolean;
}

export const formatMoney = (cents: number): string => (cents / 100).toFixed(2);

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

/** "OCT 24 – OCT 30", "Until OCT 30" or null when the flyer has no dates. */
export function formatFlyerDates(offer: Pick<AiOffer, 'validFrom' | 'validTo'>): string | null {
  if (offer.validFrom && offer.validTo) return `${shortDate(offer.validFrom)} – ${shortDate(offer.validTo)}`;
  if (offer.validTo) return `Until ${shortDate(offer.validTo)}`;
  return null;
}

/** "No Frills · Markham · 1.2 km", leaving out whatever the server does not know. */
export function describeOffer(offer: AiOffer): string {
  const parts = [offer.merchantName, offer.city, offer.distanceKm == null ? null : `${offer.distanceKm} km`];
  return parts.filter(Boolean).join(' · ');
}
