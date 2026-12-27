/**
 * The home search: filters the current flyers the screen already holds. The server has decided
 * which flyers those are.
 */
import { FlyerProduct, Hotspot, Product, StoreFlyer } from './flyerData';

export interface ProductHit {
  flyer: StoreFlyer;
  product: FlyerProduct;
}

export interface FlyerSearchResult {
  stores: StoreFlyer[];
  /** Cheapest first; products without a price last. */
  products: ProductHit[];
}

const MAX_PRODUCTS = 30;

/** Lower case without accents or punctuation, so "tylenol childrens" finds "TYLENOL CHILDREN'S". */
export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();

export function searchFlyers(flyers: StoreFlyer[], query: string): FlyerSearchResult {
  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) return { stores: [], products: [] };
  const matches = (text: string) => {
    const haystack = normalize(text);
    return words.every((word) => haystack.includes(word));
  };

  const products = flyers.flatMap((flyer) =>
    (flyer.products ?? [])
      .filter((product) => matches(`${product.brand} ${product.name}`))
      .map((product) => ({ flyer, product })),
  );
  products.sort((a, b) => (a.product.price ?? Infinity) - (b.product.price ?? Infinity) || 0);

  return {
    stores: flyers.filter((flyer) => matches(flyer.storeName)),
    products: products.slice(0, MAX_PRODUCTS),
  };
}

/** A product on the open flyer, and the hotspot that shows it. */
export interface FlyerListing {
  hotspotId: string;
  product: Product;
}

/**
 * Hotspots as the flyer is read: row by row, each from the left. Those of one row rarely share a
 * top edge exactly, so a row is whatever starts above the middle of its first one.
 */
function inReadingOrder(hotspots: Hotspot[]): Hotspot[] {
  const rows: Hotspot[][] = [];
  for (const hotspot of [...hotspots].sort((a, b) => a.y - b.y)) {
    const first = rows.at(-1)?.[0];
    if (first && hotspot.y < first.y + first.height / 2) rows.at(-1)?.push(hotspot);
    else rows.push([hotspot]);
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x));
}

/** Every product on a flyer once, in reading order. */
export function flyerListings(hotspots: Hotspot[], products: Record<string, Product>): FlyerListing[] {
  const seen = new Set<string>();
  return inReadingOrder(hotspots).flatMap(({ id, productId }) => {
      const product = products[productId];
      if (!product || seen.has(productId)) return [];
      seen.add(productId);
      return [{ hotspotId: id, product }];
    });
}

/** The listings whose brand or name has every word of the query. All of them for an empty query. */
export function matchListings(listings: FlyerListing[], query: string): FlyerListing[] {
  const words = normalize(query).split(' ').filter(Boolean);
  return listings.filter(({ product }) => {
    const text = normalize(`${product.brand} ${product.name}`);
    return words.every((word) => text.includes(word));
  });
}
