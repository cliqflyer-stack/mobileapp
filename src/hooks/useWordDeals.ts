import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFavoriteStores } from '../context/FavoriteStoresContext';
import type { WatchWord, WordDeals } from '../data/watchWords';
import { getWordDeals } from '../services/watchWordsApi';

/** The most the API takes. */
const MAX_FAVORITES = 200;

interface Found {
  /** What was asked, so that an answer to older settings is not shown for new ones. */
  asked: string;
  deals: WordDeals;
}

// Kept in memory only, so that coming back from a deal shows the list as it was.
let lastFound: ReadonlyMap<string, Found> = new Map();

/** Today's deals for the watched words, renewed on each visit and after each change. */
export function useWordDeals(words: readonly WatchWord[], cityId: string | undefined) {
  const { stores } = useFavoriteStores();
  const favoriteIds = useMemo(() => stores.slice(0, MAX_FAVORITES).map((store) => store.merchantId), [stores]);
  const [found, setFound] = useState(lastFound);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const asked = useMemo(
    () =>
      new Map(
        words.map((word) => [
          word.id,
          JSON.stringify([
            word.word, word.minCents, word.maxCents, word.favoritesOnly, word.sort, cityId,
            // Other words do not depend on the favourites.
            word.favoritesOnly || word.sort === 'favorites' ? favoriteIds : null,
          ]),
        ]),
      ),
    [words, cityId, favoriteIds],
  );
  const key = [...asked].join('\n');
  const latest = useRef({ words, asked, favoriteIds });
  useEffect(() => {
    latest.current = { words, asked, favoriteIds };
  });

  useEffect(() => {
    const request = latest.current;
    if (request.words.length === 0) return;
    const controller = new AbortController();
    getWordDeals(request.words, cityId, request.favoriteIds, controller.signal).then(
      (results) => {
        if (controller.signal.aborted) return;
        lastFound = new Map(results.map((deals) => [deals.id, { asked: request.asked.get(deals.id) ?? '', deals }]));
        setFound(lastFound);
        setFailed(false);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => controller.abort();
  }, [key, cityId, attempt]);

  const refresh = useCallback(() => {
    setFailed(false);
    setAttempt((count) => count + 1);
  }, []);

  /** Undefined while the first answer for these settings is on its way. */
  const dealsFor = useCallback(
    (id: string): WordDeals | undefined => {
      const known = found.get(id);
      return known && known.asked === asked.get(id) ? known.deals : undefined;
    },
    [found, asked],
  );

  return { dealsFor, failed, refresh, favoriteIds };
}
