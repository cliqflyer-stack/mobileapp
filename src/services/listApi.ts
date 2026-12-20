import type { ListItem, ListProduct, ProductSource, WatchItem } from '../data/listData';
import type { GuestWatch } from './guestWatchlist';
import { api } from './http';
import type { MergeItem } from './shoppingListStore';

const item = (productId: string) => `/api/v1/me/list/${encodeURIComponent(productId)}`;
const watch = (id: string) => `/api/v1/me/watchlist/${encodeURIComponent(id)}`;

/** The signed-in shopper's lists. Every call throws ApiError with a message that can be shown. */
export const listApi = {
  list: () => api<{ items: ListItem[] }>('/api/v1/me/list'),
  put: (productId: string, body: { quantity?: number; source?: ProductSource }) =>
    api<{ item: ListItem }>(item(productId), { method: 'PUT', body }),
  putCustom: (id: string, body: { name: string; merchantId: string | null; quantity?: number }) =>
    api<{ item: ListItem }>(`/api/v1/me/list/custom/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  patch: (productId: string, body: { quantity?: number; completed?: boolean }) =>
    api<{ item: ListItem }>(item(productId), { method: 'PATCH', body }),
  remove: (productId: string) => api<null>(item(productId), { method: 'DELETE' }),
  merge: (items: MergeItem[]) =>
    api<{ items: ListItem[]; skipped: string[] }>('/api/v1/me/list/merge', { method: 'POST', body: { items } }),
  /** Needs no account: current details of products on a list kept on this device. */
  preview: (productIds: string[]) =>
    api<{ products: ListProduct[] }>('/api/v1/list/preview', { method: 'POST', body: { productIds }, auth: false }),
};

export const watchApi = {
  list: () => api<{ items: WatchItem[] }>('/api/v1/me/watchlist'),
  add: (productId: string) => api<{ item: WatchItem }>('/api/v1/me/watchlist', { method: 'POST', body: { productId } }),
  setNotify: (id: string, notify: boolean) =>
    api<{ item: WatchItem }>(watch(id), { method: 'PATCH', body: { notify } }),
  remove: (id: string) => api<null>(watch(id), { method: 'DELETE' }),
};

/** Watches kept on this device. Only `merge` needs an account. */
export const guestWatchApi = {
  start: (productId: string) =>
    api<{ watch: GuestWatch; item: WatchItem }>('/api/v1/watchlist/start', {
      method: 'POST',
      body: { productId },
      auth: false,
    }),
  preview: (watches: GuestWatch[]) =>
    api<{ items: WatchItem[] }>('/api/v1/watchlist/preview', { method: 'POST', body: { watches }, auth: false }),
  merge: (watches: GuestWatch[]) =>
    api<{ items: WatchItem[]; skipped: string[] }>('/api/v1/me/watchlist/merge', { method: 'POST', body: { watches } }),
};
