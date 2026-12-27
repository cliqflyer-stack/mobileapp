/** Contract of the watched words, and what the app needs to show and edit them. */
import type { DealFilters, DealOffer, PriceRange } from './dealData';
import { formatPrice } from './listData';

export type WordSort = 'price' | 'favorites' | 'relevance' | 'ending';

export interface WordSettings extends PriceRange {
  word: string;
  /** Only deals from the stores marked with a heart on this phone. */
  favoritesOnly: boolean;
  sort: WordSort;
}

export interface WatchWord extends WordSettings {
  id: string;
  addedAt: string;
}

export interface WordDeals {
  id: string;
  /** All deals for the word; `offers` holds the first ten. */
  total: number;
  offers: DealOffer[];
}

/** The server's limit for an account. */
export const MAX_WATCH_WORDS = 30;
export const MAX_WORD_LENGTH = 80;

export const NEW_WORD: WordSettings = { word: '', minCents: null, maxCents: null, favoritesOnly: false, sort: 'price' };

export const WORD_SORT_LABELS: Record<WordSort, string> = {
  price: 'Lowest price first',
  favorites: 'Favourite stores first',
  relevance: 'Best match',
  ending: 'Ending soon',
};

/** "Up to $5.00", or null without a range. */
export function rangeLabel({ minCents, maxCents }: PriceRange): string | null {
  if (minCents === null) return maxCents === null ? null : `Up to ${formatPrice(maxCents)}`;
  return maxCents === null ? `From ${formatPrice(minCents)}` : `${formatPrice(minCents)} to ${formatPrice(maxCents)}`;
}

/** The line under a word. */
export const settingsLabel = (word: WordSettings): string =>
  [rangeLabel(word) ?? 'Showing all prices', word.favoritesOnly ? 'favourite stores' : null].filter(Boolean).join(' · ');

const MAX_CENTS = 100_000_000;

/** Cents from a typed price: null when it is empty, undefined when it cannot be read. */
export function parsePrice(text: string): number | null | undefined {
  const typed = text.replace(/[\s$]/g, '');
  if (typed === '') return null;
  const plain = /^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(typed) ? typed.replace(/,/g, '') : typed.replace(',', '.');
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(plain)) return undefined;
  const cents = Math.round(Number(plain) * 100);
  return cents <= MAX_CENTS ? cents : undefined;
}

/** A price as it is typed: "5" or "4.99". */
export const priceText = (cents: number | null): string =>
  cents === null ? '' : cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);

const plainWords = (word: string): string[] =>
  word
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9%]+/)
    .filter(Boolean);

/** False for a word that no product could match, such as "&&". */
export const isSearchable = (word: string): boolean => plainWords(word).some((part) => part !== '%');

/** "Eggs" and "egg" are one watch. The server has the last word on this for an account. */
export function isSameWord(a: string, b: string): boolean {
  const key = (word: string) =>
    plainWords(word)
      .map((part) => (part.length > 3 ? part.replace(/s$/, '') : part))
      .sort()
      .join(' ');
  return key(a) === key(b);
}

/** The results screen, showing what the word's row shows. */
export function filtersFor(word: WordSettings, favoriteIds: readonly string[]): DealFilters {
  return {
    sort: word.sort === 'favorites' ? 'price' : word.sort,
    onSale: false,
    merchantIds: word.favoritesOnly ? favoriteIds : [],
    wholeWords: true,
    range: { minCents: word.minCents, maxCents: word.maxCents },
    firstMerchantIds: word.sort === 'favorites' ? favoriteIds : undefined,
  };
}
