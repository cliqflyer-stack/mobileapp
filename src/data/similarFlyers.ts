/**
 * Which of the other current flyers are most like the one the shopper is looking at, judged by
 * what is on them. The server has decided which flyers are current; this only puts them in order.
 */
import type { StoreFlyer } from './flyerData';
import { normalize } from './flyerSearch';

/** As many as "Discover more" shows. */
const LIMIT = 5;
/** How much each likeness counts. Each is between 0 and 1. */
const WEIGHTS = { words: 0.45, brands: 0.2, categories: 0.2, storeType: 0.15 };
/** Words on product names that say nothing about what the product is. */
const FILLER = new Set([
  'and', 'the', 'with', 'for', 'from', 'pack', 'each', 'size', 'count', 'assorted', 'selected', 'variety',
  'varieties', 'value', 'large', 'small', 'medium', 'new',
]);

/** How often each word, brand or category turns up on one flyer. */
type Counts = Map<string, number>;

interface Profile {
  words: Counts;
  brands: Counts;
  categories: Counts;
}

const count = (into: Counts, key: string) => into.set(key, (into.get(key) ?? 0) + 1);

function profileOf(flyer: StoreFlyer): Profile {
  const profile: Profile = { words: new Map(), brands: new Map(), categories: new Map() };
  for (const product of flyer.products ?? []) {
    for (const word of normalize(product.name).split(' ')) {
      // Sizes such as "500g" and "2l" are left out.
      if (word.length < 3 || /\d/.test(word) || FILLER.has(word)) continue;
      count(profile.words, word.length > 3 ? word.replace(/s$/, '') : word);
    }
    const brand = normalize(product.brand);
    if (brand) profile.brands.set(brand, 1);
    const category = normalize(product.category ?? '');
    if (category && category !== 'general') count(profile.categories, category);
  }
  return profile;
}

/** Cosine of the angle between two lists of counts: 1 for the same mix, 0 for nothing shared. */
function likeness(a: Counts, b: Counts, weight: (key: string) => number = () => 1): number {
  let shared = 0;
  let lengthA = 0;
  let lengthB = 0;
  for (const [key, n] of a) {
    const scale = weight(key) ** 2;
    lengthA += n * n * scale;
    shared += n * (b.get(key) ?? 0) * scale;
  }
  for (const [key, n] of b) lengthB += (n * weight(key)) ** 2;
  return shared > 0 ? shared / Math.sqrt(lengthA * lengthB) : 0;
}

export type FlyerRef = Pick<StoreFlyer, 'id' | 'merchantId' | 'storeName'>;

const storeOf = (flyer: FlyerRef) => flyer.merchantId ?? flyer.storeName;

/**
 * Ranks `flyers` against any one of them: other stores only, one flyer a store, most alike first,
 * and among equals the bigger price cut. A flyer that is no longer in the list, such as an ended
 * one, gets the bigger price cuts.
 */
export function similarityRanking(flyers: readonly StoreFlyer[]): (to: FlyerRef) => StoreFlyer[] {
  const profiles = new Map(flyers.map((flyer) => [flyer.id, profileOf(flyer)]));
  // A word on every store's flyer tells them apart less than one on a few.
  const flyersWith: Counts = new Map();
  for (const { words } of profiles.values()) {
    for (const word of words.keys()) count(flyersWith, word);
  }
  const rarity = (word: string) => Math.log(1 + flyers.length / (flyersWith.get(word) ?? 1));
  const ranked = new Map<string, StoreFlyer[]>();

  return (to) => {
    const known = ranked.get(to.id);
    if (known) return known;

    const own = flyers.find((flyer) => flyer.id === to.id);
    const ownProfile = profiles.get(to.id);
    const score = (other: StoreFlyer) => {
      const profile = profiles.get(other.id);
      if (!ownProfile || !profile) return 0;
      const sameType = own?.categoryId != null && own.categoryId === other.categoryId;
      return (
        WEIGHTS.words * likeness(ownProfile.words, profile.words, rarity) +
        WEIGHTS.brands * likeness(ownProfile.brands, profile.brands) +
        WEIGHTS.categories * likeness(ownProfile.categories, profile.categories) +
        WEIGHTS.storeType * (sameType ? 1 : 0)
      );
    };

    const stores = new Set([storeOf(to)]);
    const best = flyers
      .filter((flyer) => flyer.id !== to.id)
      .map((flyer) => ({ flyer, score: score(flyer) }))
      .sort((a, b) => b.score - a.score || (b.flyer.discountPercent ?? 0) - (a.flyer.discountPercent ?? 0))
      .filter(({ flyer }) => {
        if (stores.has(storeOf(flyer))) return false;
        stores.add(storeOf(flyer));
        return true;
      })
      .slice(0, LIMIT)
      .map(({ flyer }) => flyer);
    ranked.set(to.id, best);
    return best;
  };
}
