import type { WatchWord, WordDeals, WordSettings } from '../data/watchWords';
import { resolveMediaUri } from './api';
import { api } from './http';

const path = (id: string) => `/api/v1/me/watch-words/${encodeURIComponent(id)}`;

/** Only what the server knows, whatever else the object carries. */
const settingsOf = ({ word, minCents, maxCents, favoritesOnly, sort }: WordSettings): WordSettings => ({
  word,
  minCents,
  maxCents,
  favoritesOnly,
  sort,
});

export const watchWordsApi = {
  list: () => api<{ words: WatchWord[] }>('/api/v1/me/watch-words'),
  add: (settings: WordSettings) =>
    api<{ word: WatchWord }>('/api/v1/me/watch-words', { method: 'POST', body: settingsOf(settings) }),
  update: (id: string, settings: WordSettings) =>
    api<{ word: WatchWord }>(path(id), { method: 'PATCH', body: settingsOf(settings) }),
  remove: (id: string) => api<null>(path(id), { method: 'DELETE' }),
  merge: (words: WatchWord[]) =>
    api<{ words: WatchWord[]; skipped: string[] }>('/api/v1/me/watch-words/merge', {
      method: 'POST',
      body: { words: words.map((word) => ({ ...settingsOf(word), id: word.id, addedAt: word.addedAt })) },
    }),
};

/** Today's deals for each word. Needs no account, and the server stores nothing. */
export async function getWordDeals(
  words: readonly WatchWord[],
  cityId: string | undefined,
  favoriteIds: readonly string[],
  signal?: AbortSignal,
): Promise<WordDeals[]> {
  const body = {
    words: words.map((word) => ({ ...settingsOf(word), id: word.id })),
    cityId,
    favoriteIds,
  };
  const data = await api<{ words: WordDeals[] }>('/api/v1/watch-words/deals', { method: 'POST', body, auth: false, signal });
  return data.words.map((word) => ({
    ...word,
    offers: word.offers.map((offer) => ({ ...offer, imageUrl: resolveMediaUri(offer.imageUrl) })),
  }));
}
