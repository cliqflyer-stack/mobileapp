import { ENV } from '../config/env';
import { Image } from 'expo-image';
import { cachedJson } from './cache';
import type { FavoriteStore } from '../context/FavoriteStoresContext';
import { priceToCents, type NewListItem } from '../data/listData';
import { StoreFlyer, Product, Hotspot, FlyerProduct } from '../data/flyerData';

export interface DynamicDeal {
  id: string;
  title: string;
  details: string;
  priceText: string;
  discountPercent?: number;
  badgeText?: string;
  imageUrl: string;
  storeName: string;
  /** The store's category, null when it has none. */
  categoryId: string | null;
  /** The store chain, null when the deal names none. */
  merchantId: string | null;
  /** The flyer it is on, null when the deal names none. */
  flyerId: string | null;
  /** The product it is about, ready for the shopping list. Null when the deal is only words. */
  product: NewListItem | null;
}

export interface Category {
  id: string;
  name: string;
}

/** The category that stands for every store, whichever category each store is in. */
export const ALL_STORES_CATEGORY_ID = 'for_you';

/**
 * Helper to resolve API URLs into full network URIs
 */
export function resolveMediaUri(url: string | null | undefined): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const cleanBase = ENV.API_BASE_URL.replace(/\/$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${cleanBase}${cleanPath}`;
}

/** Warm the disk cache for the first few flyer images so Explore/flyer screens open instantly. */
function prefetchFlyerImages(flyers: StoreFlyer[], limit = 6): void {
  const uris = flyers
    .slice(0, limit)
    .map((f) => (f.flyerImage as { uri?: string } | undefined)?.uri)
    .filter((u): u is string => Boolean(u));
  if (uris.length > 0) {
    Image.prefetch(uris, 'memory-disk').catch(() => {
      // Prefetch is best-effort.
    });
  }
}

export interface LoadOptions {
  /** Goes to the network even when the cached copy is fresh. Throws when it cannot be reached. */
  forceRefresh?: boolean;
}

const FLYERS_TTL_MS = 5 * 60 * 1000;
const FLYER_DETAIL_TTL_MS = 10 * 60 * 1000;
const DEALS_TTL_MS = 5 * 60 * 1000;
const CATEGORIES_TTL_MS = 60 * 60 * 1000;
const STORES_TTL_MS = 60 * 60 * 1000;

/** The largest price cut among a flyer's products, in whole percent. */
function largestDiscount(hotspots: any[]): number {
  let best = 0;
  for (const { product } of hotspots) {
    const regular = Number(product?.regularPrice);
    const offer = Number(product?.offerPrice);
    if (product?.offerPrice != null && regular > 0 && offer >= 0 && offer < regular) {
      best = Math.max(best, Math.floor((1 - offer / regular) * 100));
    }
  }
  return best;
}

/** Every product on a flyer, once each. */
function mapFlyerProducts(hotspots: any[]): FlyerProduct[] {
  const products = new Map<string, FlyerProduct>();
  for (const { product } of hotspots) {
    if (!product?.name) continue;
    const price = product.offerPrice ?? product.regularPrice;
    products.set(product.id, {
      id: product.id,
      name: product.name,
      brand: product.brand || '',
      unit: product.unit || undefined,
      category: product.category || undefined,
      price: price == null || !Number.isFinite(Number(price)) ? null : Number(price),
      imageUrl: resolveMediaUri(product.imageUrl),
    });
  }
  return [...products.values()];
}

// Flyer validity is decided by the API (expired flyers are excluded server-side).
function mapFlyers(data: unknown): StoreFlyer[] {
  if (!Array.isArray(data)) return [];
  return data.map((item: any) => ({
    id: item.id,
    merchantId: item.merchant?.id ?? item.merchantId ?? null,
    categoryId: item.merchant?.categoryId ?? null,
    storeName: item.merchant?.name || item.title,
    storeLogoInitial: item.merchant?.initial || item.title.charAt(0),
    storeLogoBg: item.merchant?.logoBg || '#075E50',
    storeLogoColor: item.merchant?.logoColor || '#FFFFFF',
    storeLogoUrl: resolveMediaUri(item.merchant?.logoUrl) || undefined,
    badgeText: item.badgeText || 'NEW',
    badgeVariant: item.badgeVariant || 'lime',
    flyerDate: item.subtitle || 'Weekly flyer',
    flyerImage: { uri: resolveMediaUri(item.flyerImageUrl) },
    flyerAspectRatio: item.aspectRatio || 1.7778, // Standard 9:16 vertical mobile aspect ratio
    products: mapFlyerProducts(item.hotspots || []),
    discountPercent: largestDiscount(item.hotspots || []),
    hotspots: (item.hotspots || []).map((h: any) => ({
      id: h.id,
      productId: h.productId,
      x: h.x,
      y: h.y,
      width: h.width,
      height: h.height,
    })),
  }));
}

/**
 * The current store flyers, empty when there are none.
 * Throws when the API cannot be reached and nothing is cached.
 */
export async function getFlyers(
  onRefresh?: (flyers: StoreFlyer[]) => void,
  { forceRefresh }: LoadOptions = {},
): Promise<StoreFlyer[]> {
  const data = await cachedJson<any[]>('flyers', '/api/v1/flyers', {
    ttlMs: FLYERS_TTL_MS,
    onRevalidate: onRefresh ? (fresh) => onRefresh(mapFlyers(fresh)) : undefined,
    forceRefresh,
  });
  const flyers = mapFlyers(data);
  prefetchFlyerImages(flyers);
  return flyers;
}

/**
 * A franchise's current flyers. With a store, only those for that store or for every store.
 * Throws when the API cannot be reached and nothing is cached.
 */
export async function getStoreFlyers(
  merchantId: string,
  storeLocationId?: string,
  onRefresh?: (flyers: StoreFlyer[]) => void,
): Promise<StoreFlyer[]> {
  const forStore = (data: any[]) =>
    mapFlyers(
      storeLocationId
        ? data.filter((item) => !item.storeLocationId || item.storeLocationId === storeLocationId)
        : data,
    );
  const data = await cachedJson<any[]>(
    `flyers:merchant:${merchantId}`,
    `/api/v1/flyers?status=published&merchantId=${encodeURIComponent(merchantId)}`,
    {
      ttlMs: FLYERS_TTL_MS,
      onRevalidate: onRefresh ? (fresh) => onRefresh(forStore(fresh)) : undefined,
    },
  );
  return forStore(data);
}

/**
 * One flyer by ID with its hotspots and products.
 * Throws when it cannot be loaded and nothing is cached.
 */
export async function getFlyerById(
  id: string
): Promise<{ flyer: StoreFlyer; products: Record<string, Product> }> {
  const item = await cachedJson<any>(`flyer:${id}`, `/api/v1/flyers/${encodeURIComponent(id)}`, {
    ttlMs: FLYER_DETAIL_TTL_MS,
  });

  const productsMap: Record<string, Product> = {};

  const hotspots: Hotspot[] = (item.hotspots || []).map((h: any) => {
    if (h.product) {
      productsMap[h.product.id] = {
        id: h.product.id,
        name: h.product.name,
        brand: h.product.brand || '',
        description: h.product.description || '',
        regularPrice: h.product.regularPrice == null ? null : Number(h.product.regularPrice),
        offerPrice: h.product.offerPrice == null ? null : Number(h.product.offerPrice),
        image: { uri: resolveMediaUri(h.product.imageUrl) },
        category: h.product.category || 'General',
        unit: h.product.unit || undefined,
        sku: h.product.sku || null,
        upc: h.product.upc || null,
        options: Array.isArray(h.product.options) ? h.product.options : [],
        webUrl: h.product.webUrl || null,
      };
    }
    return {
      id: h.id,
      productId: h.productId,
      x: h.x,
      y: h.y,
      width: h.width,
      height: h.height,
    };
  });

  const flyer: StoreFlyer = {
    id: item.id,
    merchantId: item.merchant?.id ?? item.merchantId ?? null,
    storeLocationId: item.storeLocationId ?? null,
    storeName: item.merchant?.name || item.title,
    storeLogoInitial: item.merchant?.initial || item.title.charAt(0),
    storeLogoBg: item.merchant?.logoBg || '#075E50',
    storeLogoColor: item.merchant?.logoColor || '#FFFFFF',
    storeLogoUrl: resolveMediaUri(item.merchant?.logoUrl) || undefined,
    badgeText: item.badgeText || 'NEW',
    badgeVariant: item.badgeVariant || 'lime',
    flyerDate: item.subtitle || 'Weekly flyer',
    flyerImage: { uri: resolveMediaUri(item.flyerImageUrl) },
    flyerAspectRatio: item.aspectRatio || 1.7778, // Standard 9:16 vertical mobile aspect ratio
    hotspots,
    // Store-level policy overrides fall back to the franchise defaults
    privacyPolicyUrl: item.storeLocation?.privacyPolicyUrl || item.merchant?.privacyPolicyUrl || null,
    termsUrl: item.storeLocation?.termsUrl || item.merchant?.termsUrl || null,
  };

  return { flyer, products: productsMap };
}

/** The flyer a product belongs to, for links that carry only the product. Null when unknown. */
export async function getProductFlyerId(productId: string): Promise<string | null> {
  const product = await cachedJson<{ flyerId?: string | null }>(
    `product:${productId}`,
    `/api/v1/products/${encodeURIComponent(productId)}`,
    { ttlMs: FLYER_DETAIL_TTL_MS },
  );
  return product.flyerId || null;
}

function dealProduct(d: any): NewListItem | null {
  const product = d.product;
  if (!product?.id) return null;
  const price = product.offerPrice ?? product.regularPrice;
  return {
    productId: product.id,
    // The product's own flyer first: that is the one it can be found on.
    flyerId: product.flyerId ?? d.flyerId ?? null,
    merchantId: d.merchantId ?? product.merchantId ?? null,
    merchantName: d.merchant?.name || '',
    name: product.name,
    brand: product.brand || '',
    unit: product.unit ?? null,
    imageUrl: resolveMediaUri(product.imageUrl),
    priceCents: price == null || !Number.isFinite(Number(price)) ? null : priceToCents(Number(price)),
    source: 'flyer',
  };
}

function mapDeals(data: unknown): DynamicDeal[] {
  if (!Array.isArray(data)) return [];
  return data.map((d: any) => ({
    id: d.id,
    title: d.title,
    details: d.details || '',
    priceText: d.priceText,
    discountPercent: d.discountPercent,
    badgeText: d.badgeText,
    imageUrl: resolveMediaUri(d.imageUrl),
    storeName: d.merchant?.name || '',
    categoryId: d.merchant?.categoryId ?? null,
    merchantId: d.merchantId ?? null,
    flyerId: d.product?.flyerId ?? d.flyerId ?? null,
    product: dealProduct(d),
  }));
}

/** The deals feed, empty when there are none. Throws when unreachable and nothing is cached. */
export async function getDeals(
  onRefresh?: (deals: DynamicDeal[]) => void,
  { forceRefresh }: LoadOptions = {},
): Promise<DynamicDeal[]> {
  const data = await cachedJson<any[]>('deals', '/api/v1/deals', {
    ttlMs: DEALS_TTL_MS,
    onRevalidate: onRefresh ? (fresh) => onRefresh(mapDeals(fresh)) : undefined,
    forceRefresh,
  });
  return mapDeals(data);
}

function mapCategories(data: unknown): Category[] {
  if (!Array.isArray(data)) return [];
  return data.map((c: any) => ({ id: c.id, name: c.name }));
}

/** Store categories in the order set in admin. Throws when unreachable and nothing is cached. */
export async function getCategories(
  onRefresh?: (categories: Category[]) => void,
  { forceRefresh }: LoadOptions = {},
): Promise<Category[]> {
  const data = await cachedJson<any[]>('categories', '/api/v1/categories', {
    ttlMs: CATEGORIES_TTL_MS,
    onRevalidate: onRefresh ? (fresh) => onRefresh(mapCategories(fresh)) : undefined,
    forceRefresh,
  });
  return mapCategories(data);
}

function mapStores(data: unknown): FavoriteStore[] {
  if (!Array.isArray(data)) return [];
  return (
    data
      // A chain without a single store has nothing to shop at yet.
      .filter((m: any) => m?.id && m.name && m.locations?.length > 0)
      .map((m: any) => ({
        merchantId: m.id,
        name: m.name,
        initial: m.initial || m.name.charAt(0),
        logoBg: m.logoBg || '#075E50',
        logoColor: m.logoColor || '#FFFFFF',
        logoUrl: resolveMediaUri(m.logoUrl) || undefined,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  );
}

/** Every store chain, by name. Throws when unreachable and nothing is cached. */
export async function getStores(onRefresh?: (stores: FavoriteStore[]) => void): Promise<FavoriteStore[]> {
  const data = await cachedJson<any[]>('merchants', '/api/v1/merchants', {
    ttlMs: STORES_TTL_MS,
    onRevalidate: onRefresh ? (fresh) => onRefresh(mapStores(fresh)) : undefined,
  });
  return mapStores(data);
}
