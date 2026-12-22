import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import type { AiSearchResponse } from '../data/aiAssistantData';
import { MAX_LIST_ITEMS } from '../data/listData';
import { foundProducts, MAX_SEARCHES, MAX_SEARCH_PRODUCTS } from '../data/searchHistoryData';
import { showMessage } from '../services/feedback';
import { historyApi } from '../services/historyApi';
import { ApiError } from '../services/http';
import { listApi } from '../services/listApi';
import { createSearchHistoryStore, HistoryState } from '../services/searchHistoryStore';
import { useAuth } from './AuthContext';

interface SearchHistoryValue extends HistoryState {
  /** Adds a finished search. Never changes between renders. */
  record: (data: AiSearchResponse) => void;
  remove: (id: string) => void;
  /** Resolves false, after a message, when the account could not be cleared. */
  clear: () => Promise<boolean>;
  refresh: () => Promise<unknown>;
}

const SearchHistoryContext = createContext<SearchHistoryValue | null>(null);

const createStore = () =>
  createSearchHistoryStore(
    {
      ...historyApi,
      preview: listApi.preview,
      save: (searches) =>
        historyApi.save(searches).catch((err) => {
          // Refused for good: sending it again would never work.
          if (err instanceof ApiError && err.status === 400) return;
          throw err;
        }),
    },
    AsyncStorage,
    (err) =>
      showMessage('Search history', err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'),
    { searches: MAX_SEARCHES, previewIds: MAX_LIST_ITEMS },
  );

export const SearchHistoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, user } = useAuth();
  const [store] = useState(createStore);
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;

  useEffect(() => {
    if (status !== 'loading') void store.setOwner(userId);
  }, [store, status, userId]);

  const record = useCallback(
    (data: AiSearchResponse) =>
      store.record({
        id: Crypto.randomUUID(),
        query: data.query,
        searchedAt: new Date().toISOString(),
        products: foundProducts(data).slice(0, MAX_SEARCH_PRODUCTS),
      }),
    [store],
  );

  const value = useMemo<SearchHistoryValue>(
    () => ({ ...state, record, remove: store.remove, clear: store.clear, refresh: store.refresh }),
    [state, store, record],
  );

  return <SearchHistoryContext.Provider value={value}>{children}</SearchHistoryContext.Provider>;
};

export function useSearchHistory(): SearchHistoryValue {
  const value = useContext(SearchHistoryContext);
  if (!value) throw new Error('useSearchHistory must be used inside <SearchHistoryProvider>');
  return value;
}
