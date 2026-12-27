import type { ListItem } from '../data/listData';
import { api } from './http';

export interface ListPerson {
  id: string;
  name: string;
  isYou: boolean;
}

/** Who uses the shopper's list. The server decides who may join and who may remove whom. */
export interface ListSharing {
  /** Empty while the list is not shared. Otherwise its owner first. */
  people: ListPerson[];
  isOwner: boolean;
  maxPeople: number;
}

const PATH = '/api/v1/me/list-sharing';

/** Sharing one shopping list. Every call needs an account and throws ApiError with a message that can be shown. */
export const sharingApi = {
  get: () => api<ListSharing>(PATH),
  /** Leaves the shared list, keeping a copy. */
  leave: () => api<null>(PATH, { method: 'DELETE' }),
  removePerson: (id: string) => api<null>(`${PATH}/people/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createInvite: () => api<{ token: string; expiresAt: string }>(`${PATH}/invites`, { method: 'POST' }),
  /** Who sent the link. Does not use it up. */
  previewInvite: (token: string) =>
    api<{ inviterName: string }>(`${PATH}/invites/preview`, { method: 'POST', body: { token } }),
  acceptInvite: (token: string) =>
    api<{ items: ListItem[]; sharing: ListSharing }>(`${PATH}/invites/accept`, { method: 'POST', body: { token } }),
};
