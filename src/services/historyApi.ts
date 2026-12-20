import type { HistorySearch, NewHistorySearch } from '../data/searchHistoryData';
import { api } from './http';

const PATH = '/api/v1/me/search-history';

/** The signed-in shopper's SwippeAI searches. Every call throws ApiError with a message that can be shown. */
export const historyApi = {
  list: () => api<{ searches: HistorySearch[] }>(PATH),
  save: (searches: NewHistorySearch[]) => api<null>(PATH, { method: 'POST', body: { searches } }),
  remove: (id: string) => api<null>(`${PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clear: () => api<null>(PATH, { method: 'DELETE' }),
};
