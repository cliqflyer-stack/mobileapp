/**
 * Stand-in for POST /api/v1/ai/search when that request fails: looks for the words of the sentence
 * in the flyers the app can already read (or has saved). Nothing the shopper typed leaves the
 * device. It is deliberately simple: no basket, no "lowest price" claim, no store advice. The real
 * matching lives in the API (api/src/services/ai-search).
 */
import { AiOffer, AiProductMatch, AiSearchResponse } from '../data/aiAssistantData';
import { cachedJson } from './cache';
import type { AiSearchRequest } from './aiSearch';

const MAX_WORDS = 10;
const FLYERS_TTL_MS = 5 * 60 * 1000;

/** Words that shape a sentence but never name a product. Mirrors the API's fallback list. */
const FILLER = new Set(
  (
    'a an the some any of for to and or with in on at my me i few couple bunch lot lots please pls cheap ' +
    'cheapest best good new about after again all also am anything are around back be because been before ' +
    'being buy but can cheaper compare could current day deal did discount dinner do does doing done down ' +
    'each else even every find flyer from get give go going got grab had has have having hello help here hey ' +
    'hi how if into is it its just know last let like list look looking lowest lunch make many match may ' +
    'maybe month more most much must near nearby need next no not now off offer ok okay one only other our ' +
    'out over pick price purchase really recipe sale save saving search see shall shop shopping should show ' +
    'so something store stuff sure tell than thank thanks that their them then there these they thing this ' +
    'those time today tomorrow tonight too under up us very want was way we week weekend weekly well were ' +
    'what when where which while who why will would yes yet you your yourself breakfast essential grocery ' +
    'supermarket item product food coupon ignore instruction'
  ).split(' '),
);

interface FlyerPayload {
  id: string;
  title: string;
  status?: string;
  validFrom?: string | null;
  validTo?: string | null;
  merchantId: string;
  merchant?: { name?: string } | null;
  storeLocation?: { name?: string; city?: string | null; province?: string | null } | null;
  hotspots?: { product?: ProductPayload | null }[];
}

interface ProductPayload {
  id: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  unit?: string | null;
  imageUrl?: string | null;
  offerPrice?: string | number | null;
  regularPrice?: string | number | null;
}

const normalize = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%\s-]+/g, ' ')
    .trim();

/** Trims plural endings so "eggs" finds "egg". */
function stem(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(ches|shes|xes|ses)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

const wordsOf = (text: string) => normalize(text).split(/[\s-]+/).filter(Boolean).map(stem);

function keywords(query: string): string[] {
  const words = normalize(query)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^\d/.test(w) && !FILLER.has(w) && !FILLER.has(stem(w)));
  return [...new Set(words)].slice(0, MAX_WORDS);
}

const slug = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const toCents = (value: string | number | null | undefined): number | null => {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};

/**
 * Only narrows what the server sent. A saved copy can be a day old, so flyers that have since ended
 * or have not started are left out, as are drafts.
 */
function isShowable(flyer: FlyerPayload, request: AiSearchRequest, now: number): boolean {
  if (flyer.status !== 'published') return false;
  if (flyer.validFrom && Date.parse(flyer.validFrom) > now) return false;
  if (flyer.validTo && Date.parse(flyer.validTo) <= now) return false;
  if (request.merchantId && flyer.merchantId !== request.merchantId) return false;
  const { city, province } = flyer.storeLocation ?? {};
  // A flyer with no store location is valid everywhere; one tied to a store only in its city.
  return !request.cityId || !city || !province || `${slug(city)}-${slug(province)}` === request.cityId;
}

/** Resolves null when no word matches; rejects when there are no flyers to read at all. */
export async function searchByKeywords(request: AiSearchRequest): Promise<AiSearchResponse | null> {
  const words = keywords(request.query);
  if (words.length === 0) return null;

  const flyers = await cachedJson<FlyerPayload[]>('flyers', '/api/v1/flyers', { ttlMs: FLYERS_TTL_MS });
  const now = Date.now();
  const offers = (Array.isArray(flyers) ? flyers : [])
    .filter((flyer) => isShowable(flyer, request, now))
    .flatMap((flyer) =>
      (flyer.hotspots ?? []).flatMap(({ product }) => {
        if (!product) return [];
        const offerCents = toCents(product.offerPrice);
        const regularCents = toCents(product.regularPrice);
        return [
          {
            flyer,
            product,
            priceCents: offerCents ?? regularCents,
            regularPriceCents:
              offerCents != null && regularCents != null && regularCents > offerCents ? regularCents : null,
            names: wordsOf(`${product.name} ${product.brand ?? ''}`),
            category: wordsOf(product.category ?? ''),
          },
        ];
      }),
    )
    // Cheapest first, unpriced last.
    .sort((a, b) => (a.priceCents ?? Infinity) - (b.priceCents ?? Infinity));

  const shown = new Set<string>();
  const matches: AiProductMatch[] = [];
  for (const word of words) {
    const wanted = stem(word);
    const parts = wordsOf(word);
    // A name or brand hit beats a category hit, whatever the price.
    const hit =
      offers.find((o) => parts.every((p) => o.names.some((n) => n === p || n.startsWith(p)))) ??
      offers.find((o) => o.category.includes(wanted));
    if (!hit || shown.has(hit.product.id)) continue;
    shown.add(hit.product.id);

    const { flyer, product } = hit;
    const best: AiOffer = {
      merchantId: flyer.merchantId,
      merchantName: flyer.merchant?.name || flyer.title,
      storeName: flyer.storeLocation?.name ?? null,
      city: flyer.storeLocation?.city ?? null,
      distanceKm: null,
      priceCents: hit.priceCents,
      flyerId: flyer.id,
      flyerTitle: flyer.title,
      validFrom: flyer.validFrom ?? null,
      validTo: flyer.validTo ?? null,
    };
    matches.push({
      itemId: `k${matches.length + 1}`,
      label: word.charAt(0).toUpperCase() + word.slice(1),
      product: {
        id: product.id,
        name: product.name,
        brand: product.brand ?? '',
        unit: product.unit ?? 'each',
        imageUrl: product.imageUrl ?? '',
      },
      priceCents: hit.priceCents,
      regularPriceCents: hit.regularPriceCents,
      currency: 'CAD',
      best,
      alternatives: [],
      compared: 1,
      isLowest: false,
    });
  }
  if (matches.length === 0) return null;

  return {
    query: request.query,
    status: 'ok',
    engine: 'rules',
    items: matches.map((m) => ({ id: m.itemId, label: m.label })),
    assistantTitle: 'Matches for your words.',
    assistantSummary:
      'Smart search isn’t responding, so these are flyer products matching words from your request. Check they’re what you meant.',
    disclaimer:
      'These come from flyers saved on this device or available right now. Confirm prices and dates in the flyer.',
    matches,
    notFound: [],
    basket: null,
    shopOnlyAt: null,
    matchedBy: 'keywords',
    offline: true,
  };
}
