import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { WatchItem } from '../data/listData';
import { showMessage } from '../services/feedback';
import { ApiError } from '../services/http';
import { watchApi } from '../services/listApi';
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
  setNotify: (id: string, notify: boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
}

const WatchlistContext = createContext<WatchlistValue | null>(null);

interface Loaded {
  userId: string | null;
  items: readonly WatchItem[];
  status: WatchlistValue['status'];
  stale: boolean;
}

const empty = (userId: string | null): Loaded => ({ userId, items: [], status: 'loading', stale: false });

const explain = (err: unknown) =>
  showMessage('Watch list', err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');

/**
 * Prices are only meaningful fresh, so nothing is stored on the device: the list is read when
 * someone signs in and each time the screen opens.
 */
export const WatchlistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status: authStatus, user } = useAuth();
  const userId = authStatus === 'signedIn' ? (user?.id ?? null) : null;
  const [loaded, setLoaded] = useState<Loaded>(() => empty(null));
  // Someone else's list is never shown, not even for the moment before theirs has loaded.
  const current = loaded.userId === userId ? loaded : empty(userId);
  /** Counts changes, to notice an answer that was read before one of them. */
  const changes = useRef(0);

  /** Applies only while the same person is signed in. */
  const update = useCallback(
    (change: (state: Loaded) => Loaded) =>
      setLoaded((state) => (state.userId === userId ? change(state) : change(empty(userId)))),
    [userId],
  );

  const latestUser = useRef(userId);
  useEffect(() => {
    latestUser.current = userId;
  }, [userId]);

  const refresh = useCallback(async () => {
    if (!userId) return;
    update((state) => (state.status === 'error' ? { ...state, status: 'loading' } : state));
    for (;;) {
      const before = changes.current;
      try {
        const { items } = await watchApi.list();
        if (latestUser.current !== userId) return;
        if (changes.current !== before) continue;
        update((state) => ({ ...state, items, status: 'ready', stale: false }));
      } catch {
        if (latestUser.current !== userId) return;
        update((state) => (state.status === 'ready' ? { ...state, stale: true } : { ...state, status: 'error' }));
      }
      return;
    }
  }, [userId, update]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads the list of the person who just signed in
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
      try {
        const { item } = await watchApi.add(productId);
        if (latestUser.current === userId) replace(item);
        return true;
      } catch (err) {
        explain(err);
        return false;
      }
    },
    [replace, userId],
  );

  const unwatch = useCallback(
    async (id: string) => {
      try {
        await watchApi.remove(id);
        if (latestUser.current !== userId) return;
        changes.current += 1;
        update((state) => ({ ...state, items: state.items.filter((i) => i.id !== id) }));
      } catch (err) {
        explain(err);
      }
    },
    [update, userId],
  );

  const setNotify = useCallback(
    async (id: string, notify: boolean) => {
      try {
        const { item } = await watchApi.setNotify(id, notify);
        if (latestUser.current === userId) replace(item);
        return true;
      } catch (err) {
        explain(err);
        return false;
      }
    },
    [replace, userId],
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
