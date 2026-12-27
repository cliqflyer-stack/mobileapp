import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StoreFlyer } from '../data/flyerData';
import { lightColors } from '../theme';

/** A store chain the shopper marked with a heart. */
export interface FavoriteStore {
  merchantId: string;
  name: string;
  initial: string;
  logoBg: string;
  logoColor: string;
  /** Missing for a store without a logo, and for favourites kept by older versions. */
  logoUrl?: string;
}

interface FavoriteStoresValue {
  stores: readonly FavoriteStore[];
  has: (merchantId: string | null) => boolean;
  toggle: (store: FavoriteStore) => void;
  clear: () => void;
}

/** The chain a flyer belongs to. Null when the flyer names none. */
export const favoriteFromFlyer = (flyer: StoreFlyer): FavoriteStore | null =>
  flyer.merchantId === null
    ? null
    : {
        merchantId: flyer.merchantId,
        name: flyer.storeName,
        initial: flyer.storeLogoInitial,
        logoBg: flyer.storeLogoBg,
        logoColor: flyer.storeLogoColor ?? lightColors.textOnBrand,
        logoUrl: flyer.storeLogoUrl,
      };

const KEY = 'swippe:pref:favorite-stores';

const FavoriteStoresContext = createContext<FavoriteStoresValue | null>(null);

const isStore = (value: unknown): value is FavoriteStore => {
  const store = value as Partial<FavoriteStore> | null;
  return (
    [store?.merchantId, store?.name, store?.initial, store?.logoBg, store?.logoColor].every(
      (field) => typeof field === 'string',
    ) &&
    (store?.logoUrl === undefined || typeof store.logoUrl === 'string')
  );
};

/** Favourite stores, kept on this device only. */
export const FavoriteStoresProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [stores, setStores] = useState<readonly FavoriteStore[]>([]);
  /** Nothing is written before the stored list has been read, or it would be lost. */
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const stored: unknown = JSON.parse(raw ?? '[]');
        if (!active || !Array.isArray(stored)) return;
        // Keep a heart that was tapped while this was loading.
        setStores((current) => {
          const ids = new Set(current.map((s) => s.merchantId));
          return [...stored.filter(isStore).filter((s) => !ids.has(s.merchantId)), ...current];
        });
      })
      .catch(() => undefined)
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify(stores)).catch(() => undefined);
  }, [loaded, stores]);

  const toggle = useCallback(
    (store: FavoriteStore) =>
      setStores((current) =>
        current.some((s) => s.merchantId === store.merchantId)
          ? current.filter((s) => s.merchantId !== store.merchantId)
          : [...current, store],
      ),
    [],
  );

  const clear = useCallback(() => setStores([]), []);

  const value = useMemo<FavoriteStoresValue>(() => {
    const ids = new Set(stores.map((s) => s.merchantId));
    return { stores, has: (merchantId) => merchantId !== null && ids.has(merchantId), toggle, clear };
  }, [stores, toggle, clear]);

  return <FavoriteStoresContext.Provider value={value}>{children}</FavoriteStoresContext.Provider>;
};

export function useFavoriteStores(): FavoriteStoresValue {
  const value = useContext(FavoriteStoresContext);
  if (!value) throw new Error('useFavoriteStores must be used inside <FavoriteStoresProvider>');
  return value;
}
