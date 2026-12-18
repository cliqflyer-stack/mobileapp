import type { ListItem, ListProduct, ListSource, WatchItem } from '../data/listData';
import { api } from './http';

const item = (productId: string) => `/api/v1/me/list/${encodeURIComponent(productId)}`;
const watch = (id: string) => `/api/v1/me/watchlist/${encodeURIComponent(id)}`;

/** The signed-in shopper's lists. Every call throws ApiError with a message that can be shown. */
export const listApi = {
  list: () => api<{ items: ListItem[] }>('/api/v1/me/list'),
  put: (productId: string, body: { quantity?: number; source?: ListSource }) =>
    api<{ item: ListItem }>(item(productId), { method: 'PUT', body }),
  patch: (productId: string, body: { quantity?: number; completed?: boolean }) =>
    api<{ item: ListItem }>(item(productId), { method: 'PATCH', body }),
  remove: (productId: string) => api<null>(item(productId), { method: 'DELETE' }),
  merge: (items: Pick<ListItem, 'productId' | 'quantity' | 'completed' | 'source'>[]) =>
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
