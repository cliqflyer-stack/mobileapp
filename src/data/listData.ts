/** Contract of the shopping list and watch list endpoints. Prices are integer cents. */

/** Decided by the server: the app never works out for itself whether a flyer is current. */
export type OfferStatus = 'current' | 'upcoming' | 'ended';
/** `custom` was typed in by the shopper: it has a name and perhaps a store, but no product. */
export type ListSource = 'flyer' | 'ai' | 'custom';
export type ProductSource = Exclude<ListSource, 'custom'>;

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
> & { source: ProductSource };

export const MAX_QUANTITY = 99;
export const MAX_LIST_ITEMS = 200;
export const MAX_CUSTOM_NAME = 100;

/** Where a typed item goes: a store, or with `merchantId` null the shopper's own list. */
export interface ListTarget {
  merchantId: string | null;
  merchantName: string;
}

export const MY_LIST: ListTarget = { merchantId: null, merchantName: 'My List' };

/** One line of text, the way the server stores it. */
export const cleanName = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, MAX_CUSTOM_NAME).trim();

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

export const MY_LIST_KEY = 'my-list';

/** The shopper's own list, then one group per store chain in the order their first item was added. */
export function groupByStore(items: readonly ListItem[]): StoreGroup[] {
  const groups = new Map<string, StoreGroup>([[MY_LIST_KEY, { key: MY_LIST_KEY, ...MY_LIST, data: [] }]]);
  for (const item of items) {
    const key = item.merchantId ?? (item.source === 'custom' ? MY_LIST_KEY : item.merchantName);
    const group = groups.get(key) ?? { key, merchantId: item.merchantId, merchantName: item.merchantName, data: [] };
    group.data.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

const STAPLES = ['Milk', 'Cheese', 'Eggs', 'Bread', 'Bananas', 'Butter', 'Chicken', 'Coffee'];

/**
 * What to offer while typing: names typed before, newest first, then common groceries. Leaves out
 * what is still to be bought from the same place.
 */
export function suggestNames(
  typed: readonly string[],
  items: readonly ListItem[],
  target: ListTarget,
  text: string,
  count: number,
): string[] {
  const query = cleanName(text).toLowerCase();
  const seen = new Set(
    items
      .filter((item) => !item.completed && item.source === 'custom' && item.merchantId === target.merchantId)
      .map((item) => item.name.toLowerCase()),
  );
  const found: string[] = [];
  for (const name of [...typed, ...STAPLES]) {
    const key = name.toLowerCase();
    if (seen.has(key) || key === query || !key.includes(query)) continue;
    seen.add(key);
    found.push(name);
    if (found.length === count) break;
  }
  return found;
}

/** The total of what can be bought at a known price now; unpriced products are only counted. */
export function listTotal(items: readonly ListItem[]): { totalCents: number; counted: number; left: number } {
  let totalCents = 0;
  let counted = 0;
  let left = 0;
  for (const item of items) {
    // Nobody expects a price on something they typed.
    if (item.source === 'custom') continue;
    if (item.offerStatus !== 'current' || item.priceCents === null) {
      left += 1;
      continue;
    }
    totalCents += item.priceCents * item.quantity;
    counted += 1;
  }
  return { totalCents, counted, left };
}
