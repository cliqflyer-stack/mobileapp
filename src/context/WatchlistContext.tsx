import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WatchItem } from '../data/listData';
import { showMessage } from '../services/feedback';
import { createGuestWatchlist, MAX_WATCHES } from '../services/guestWatchlist';
import { ApiError } from '../services/http';
import { guestWatchApi, watchApi } from '../services/listApi';
import { useAuth } from './AuthContext';

interface WatchlistValue {
  items: readonly WatchItem[];
  status: 'loading' | 'ready' | 'error';
  /** True when what is shown could not be renewed. */
  stale: boolean;
  signedIn: boolean;
  /** The watch a product belongs to, also when it was started from an earlier flyer. */
  find: (productId: string) => WatchItem | undefined;
  watch: (productId: string) => Promise<boolean>;
  unwatch: (id: string) => Promise<void>;
  /** Alerts are sent to an account, so this one needs someone to be signed in. */
  setNotify: (id: string, notify: boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
}

const WatchlistContext = createContext<WatchlistValue | null>(null);

/** `undefined` until the stored session has been checked, `null` when signed out. */
type Owner = string | null | undefined;

interface Loaded {
  owner: Owner;
  items: readonly WatchItem[];
  status: WatchlistValue['status'];
  stale: boolean;
}

const empty = (owner: Owner): Loaded => ({ owner, items: [], status: 'loading', stale: false });

const explain = (err: unknown) =>
  showMessage('Watch list', err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');

const guestList = createGuestWatchlist(guestWatchApi, AsyncStorage);

/** Moves what was watched before signing in. When that fails it stays on the device for next time. */
async function moveGuestList(): Promise<void> {
  const skipped = await guestList.moveToAccount().catch(() => 0);
  if (skipped === 0) return;
  showMessage(
    'Watch list',
    `${skipped} ${skipped === 1 ? 'product' : 'products'} from this device couldn't be added to your account. You can watch up to ${MAX_WATCHES}.`,
  );
}

/**
 * Signed in, the list is the account's: prices are only meaningful fresh, so nothing is stored on
 * the device. Signed out, the device keeps the list. Either way it is read again each time the
 * screen opens.
 */
export const WatchlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'signedIn' ? (user?.id ?? null) : null;
  const owner: Owner = authStatus === 'loading' ? undefined : userId;
  const [loaded, setLoaded] = useState<Loaded>(() => empty(undefined));
  // Someone else's list is never shown, not even for the moment before theirs has loaded.
  const current = loaded.owner === owner ? loaded : empty(owner);
  /** Counts changes, to notice an answer that was read before one of them. */
  const changes = useRef(0);

  /** Applies only while the same person is signed in. */
  const update = useCallback(
    (change: (state: Loaded) => Loaded) =>
      setLoaded((state) => (state.owner === owner ? change(state) : change(empty(owner)))),
    [owner],
  );

  const latestOwner = useRef(owner);
  useEffect(() => {
    latestOwner.current = owner;
  }, [owner]);

  const refresh = useCallback(async () => {
    if (owner === undefined) return;
    update((state) => (state.status === 'error' ? { ...state, status: 'loading' } : state));
    if (owner !== null) await moveGuestList();
    for (;;) {
      const before = changes.current;
      try {
        if (owner === null) {
          // What the device has is shown at once; the prices follow.
          const saved = await guestList.saved();
          if (latestOwner.current !== owner) return;
          if (changes.current !== before) continue;
          update((state) => (state.status === 'ready' ? state : { ...state, items: saved, status: 'ready' }));
        }
        const items = owner === null ? await guestList.refresh() : (await watchApi.list()).items;
        if (latestOwner.current !== owner) return;
        if (changes.current !== before) continue;
        update((state) => ({ ...state, items, status: 'ready', stale: false }));
      } catch {
        if (latestOwner.current !== owner) return;
        update((state) => (state.status === 'ready' ? { ...state, stale: true } : { ...state, status: 'error' }));
      }
      return;
    }
  }, [owner, update]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the list of whoever uses the app now
    void refresh();
  }, [refresh]);

  const replace = useCallback(
    (item: WatchItem) => {
      changes.current += 1;
      update((state) => ({
        ...state,
        items: state.items.some((i) => i.id === item.id)
          ? state.items.map((i) => (i.id === item.id ? item : i))
          : [item, ...state.items],
      }));
    },
    [update],
  );

  const watch = useCallback(
    async (productId: string) => {
      if (owner === undefined) return false;
      try {
        const item = owner === null ? await guestList.add(productId) : (await watchApi.add(productId)).item;
        if (!item) {
          showMessage('Watch list', `You can watch up to ${MAX_WATCHES} products. Remove one first.`);
          return false;
        }
        if (latestOwner.current === owner) replace(item);
        return true;
      } catch (err) {
        explain(err);
        return false;
      }
    },
    [replace, owner],
  );

  const unwatch = useCallback(
    async (id: string) => {
      try {
        await (owner === null ? guestList.remove(id) : watchApi.remove(id));
        if (latestOwner.current !== owner) return;
        changes.current += 1;
        update((state) => ({ ...state, items: state.items.filter((i) => i.id !== id) }));
      } catch (err) {
        explain(err);
      }
    },
    [update, owner],
  );

  const setNotify = useCallback(
    async (id: string, notify: boolean) => {
      try {
        const { item } = await watchApi.setNotify(id, notify);
        if (latestOwner.current === owner) replace(item);
        return true;
      } catch (err) {
        explain(err);
        return false;
      }
    },
    [replace, owner],
  );

  const { items, status, stale } = current;
  const value = useMemo<WatchlistValue>(
    () => ({
      items,
      status,
      stale,
      signedIn: userId !== null,
      find: (productId) => items.find((item) => item.productIds.includes(productId)),
      watch,
      unwatch,
      setNotify,
      refresh,
    }),
    [items, status, stale, userId, watch, unwatch, setNotify, refresh],
  );

  return <WatchlistContext.Provider value={value}>{children}</WatchlistContext.Provider>;
};

export function useWatchlist(): WatchlistValue {
  const value = useContext(WatchlistContext);
  if (!value) throw new Error('useWatchlist must be used inside <WatchlistProvider>');
  return value;
}
