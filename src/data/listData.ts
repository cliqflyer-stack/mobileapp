/** Contract of the shopping list and watch list endpoints. Prices are integer cents. */

/** Decided by the server: the app never works out for itself whether a flyer is current. */
export type OfferStatus = 'current' | 'upcoming' | 'ended';
export type ListSource = 'flyer' | 'ai';

export interface ListProduct {
  productId: string;
  flyerId: string | null;
  merchantId: string | null;
  merchantName: string;
  city: string | null;
  name: string;
  brand: string;
  unit: string | null;
  imageUrl: string;
  priceCents: number | null;
  currency: string;
  offerStatus: OfferStatus;
}

export interface ListItem extends ListProduct {
  quantity: number;
  completed: boolean;
  source: ListSource;
}

/** What a screen knows about a product when it is added. The server fills in the rest. */
export type NewListItem = Pick<
  ListProduct,
  'productId' | 'flyerId' | 'merchantId' | 'merchantName' | 'name' | 'brand' | 'unit' | 'imageUrl' | 'priceCents'
> & { source: ListSource };

export const MAX_QUANTITY = 99;
export const MAX_LIST_ITEMS = 200;

export interface WatchItem {
  id: string;
  productId: string;
  /** Null when no current flyer has the product. */
  flyerId: string | null;
  /** Every product that stands for this watch, on this and on later flyers. */
  productIds: string[];
  merchantName: string;
  city: string | null;
  name: string;
  unit: string | null;
  imageUrl: string;
  baselineCents: number;
  currentCents: number | null;
  status: 'drop' | 'up' | 'same' | 'unavailable';
  changeCents: number;
  validTo: string | null;
  notify: boolean;
}

export const formatPrice = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** Dollars as the flyer endpoints send them, to cents. */
export const priceToCents = (price: number | null): number | null => (price === null ? null : Math.round(price * 100));

/** "each" says nothing on a card. */
export const unitLabel = (unit: string | null): string => (unit && unit.toLowerCase() !== 'each' ? unit : '');

export interface StoreGroup {
  key: string;
  merchantId: string | null;
  merchantName: string;
  data: ListItem[];
}

/** One group per store chain, in the order their first item was added. */
export function groupByStore(items: readonly ListItem[]): StoreGroup[] {
  const groups = new Map<string, StoreGroup>();
  for (const item of items) {
    const key = item.merchantId ?? item.merchantName;
    const group = groups.get(key) ?? { key, merchantId: item.merchantId, merchantName: item.merchantName, data: [] };
    group.data.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** The total of what can be bought at a known price now; the rest is only counted. */
export function listTotal(items: readonly ListItem[]): { totalCents: number; counted: number; left: number } {
  let totalCents = 0;
  let counted = 0;
  for (const item of items) {
    if (item.offerStatus !== 'current' || item.priceCents === null) continue;
    totalCents += item.priceCents * item.quantity;
    counted += 1;
  }
  return { totalCents, counted, left: items.length - counted };
}
