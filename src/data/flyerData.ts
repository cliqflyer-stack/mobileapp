import { ImageSourcePropType } from 'react-native';

export interface Product {
  id: string;
  name: string;
  brand: string;
  description: string;
  /** Null when the flyer shows the product without a price. */
  regularPrice: number | null;
  offerPrice: number | null;
  image: ImageSourcePropType;
  category: string;
  unit?: string;
  sku?: string | null;
  upc?: string | null;
  options?: { label: string; value: string }[];
  /** Third-party web page for the product; null when it has none. */
  webUrl?: string | null;
}

/** Legal links shown at the bottom of the product sheet (franchise default, store override). */
export interface LegalLinks {
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
}

export interface Hotspot {
  id: string;
  productId: string;
  /** Normalized 0–1 coordinates relative to flyer width and height */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A product shown on a flyer, for the home search. */
export interface FlyerProduct {
  id: string;
  name: string;
  brand: string;
  unit?: string;
  category?: string;
  /** The offer price, else the regular one. Null when the flyer shows neither. */
  price: number | null;
  imageUrl: string;
}

export interface StoreFlyer {
  id: string;
  merchantId: string | null;
  /** The one store the flyer is for; null when it runs at every store of the merchant. Set on a single flyer. */
  storeLocationId?: string | null;
  /** The store's category. Set on the flyer list, where the home page filters by it. */
  categoryId?: string | null;
  storeName: string;
  storeLogoInitial: string;
  storeLogoBg: string;
  storeLogoColor?: string;
  storeLogoUrl?: string;
  badgeText: string;
  badgeVariant?: 'lime' | 'dark' | 'red';
  flyerDate: string;
  flyerImage: any;
  flyerAspectRatio: number; // height / width
  hotspots: Hotspot[];
  /** Every product on the flyer. Set on the flyer list, where the home search reads it. */
  products?: FlyerProduct[];
  /** Largest price cut on the flyer, in whole percent. 0 when no product shows one. */
  discountPercent?: number;
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
}
