import React, { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { cleanName, ListItem, ListTarget, MAX_LIST_ITEMS, MAX_QUANTITY, NewListItem } from '../data/listData';
import { showMessage } from '../services/feedback';
import { ApiError } from '../services/http';
import { listApi } from '../services/listApi';
import { createShoppingListStore, ListState } from '../services/shoppingListStore';
import { useAuth } from './AuthContext';

interface ShoppingListValue extends ListState {
  has: (productId: string) => boolean;
  add: (product: NewListItem) => boolean;
  /** Adds something typed in. Returns false when there is nothing to add or no room for it. */
  addCustom: (text: string, target: ListTarget) => boolean;
  remove: (productId: string) => void;
  /** Forgets the names typed before. The list itself stays as it is. */
  clearTyped: () => Promise<unknown>;
  setQuantity: (productId: string, quantity: number) => void;
  setCompleted: (productId: string, completed: boolean) => void;
  refresh: () => Promise<void>;
}

const ShoppingListContext = createContext<ShoppingListValue | null>(null);

const createStore = () =>
  createShoppingListStore(
    listApi,
    AsyncStorage,
    (err) =>
      showMessage('Shopping list', err instanceof ApiError ? err.message : 'Something went wrong. Please try again.'),
    { items: MAX_LIST_ITEMS, quantity: MAX_QUANTITY },
    randomUUID,
  );

export const ShoppingListProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status, user } = useAuth();
  const [store] = useState(createStore);
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  const userId = status === 'signedIn' ? (user?.id ?? null) : null;

  useEffect(() => {
    if (status !== 'loading') void store.setOwner(userId);
  }, [store, status, userId]);

  const value = useMemo<ShoppingListValue>(() => {
    const orSayFull = (added: boolean) => {
      if (!added) showMessage('Shopping list', `Your list is full (${MAX_LIST_ITEMS} items). Remove something first.`);
      return added;
    };
    const ids = new Set(state.items.map((item: ListItem) => item.productId));
    return {
      ...state,
      has: (productId) => ids.has(productId),
      add: (product) => orSayFull(store.add(product)),
      addCustom: (text, target) => {
        const name = cleanName(text);
        return name !== '' && orSayFull(store.addCustom(name, target));
      },
      remove: store.remove,
      clearTyped: store.clearTyped,
      setQuantity: store.setQuantity,
      setCompleted: store.setCompleted,
      refresh: store.refresh,
    };
  }, [state, store]);

  return <ShoppingListContext.Provider value={value}>{children}</ShoppingListContext.Provider>;
};

export function useShoppingList(): ShoppingListValue {
  const value = useContext(ShoppingListContext);
  if (!value) throw new Error('useShoppingList must be used inside <ShoppingListProvider>');
  return value;
}
