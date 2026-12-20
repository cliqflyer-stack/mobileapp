/** Contract of the search history endpoints, and what the app keeps of a SwippeAI search. */
import { AiSearchResponse, optionAsMatch } from './aiAssistantData';
import type { ListProduct } from './listData';

export const MAX_SEARCHES = 50;
export const MAX_SEARCH_PRODUCTS = 12;

export interface HistorySearch {
  id: string;
  query: string;
  searchedAt: string;
  /** `offerStatus` is decided by the server: `ended` once the flyer is no longer active. */
  products: ListProduct[];
}

/** What is sent to the account. The server looks the products up itself. */
export interface NewHistorySearch {
  id: string;
  query: string;
  searchedAt: string;
  productIds: string[];
}

/** The products of an answer: the best match of every item first, then the further ones. */
export function foundProducts(data: AiSearchResponse): ListProduct[] {
  const further = data.matches.flatMap((m) => (m.others ?? []).map((option) => optionAsMatch(m, option)));
  const products = new Map<string, ListProduct>();
  for (const { product, best, priceCents, currency } of [...data.matches, ...further]) {
    if (products.has(product.id)) continue;
    products.set(product.id, {
      productId: product.id,
      flyerId: best.flyerId,
      merchantId: best.merchantId,
      merchantName: best.merchantName,
      city: best.city,
      name: product.name,
      brand: product.brand,
      unit: product.unit || null,
      imageUrl: product.imageUrl,
      priceCents,
      currency,
      // The search only returns what is on a current flyer.
      offerStatus: 'current',
    });
  }
  return [...products.values()];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Today, 3:04 PM", "Yesterday, 9:30 AM" or "Oct 24, 3:04 PM", in the phone's time zone. */
export function formatSearchedAt(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const hours = date.getHours();
  const time = `${hours % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  const year = date.getFullYear() === now.getFullYear() ? '' : ` ${date.getFullYear()}`;
  return `${MONTHS[date.getMonth()]} ${date.getDate()}${year}, ${time}`;
}
