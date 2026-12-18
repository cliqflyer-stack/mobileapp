/**
 * The home search: filters the current flyers the screen already holds. The server has decided
 * which flyers those are.
 */
import { FlyerProduct, StoreFlyer } from './flyerData';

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
const normalize = (text: string) =>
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
