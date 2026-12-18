import { useCallback, useEffect, useRef, useState } from 'react';
import { DealFilters, DealPage, offerKey } from '../data/dealData';
import { ApiError } from '../services/http';
import { searchOffers } from '../services/offersApi';

interface Loaded {
  key: string;
  page: DealPage;
}

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';

/**
 * Deal results, one page at a time. While a changed filter or order is loading, the previous
 * answer for the same search stays on screen.
 */
export function useDealSearch(query: string, cityId: string | undefined, filters: DealFilters, initial: DealPage | null) {
  const key = JSON.stringify([query, cityId, filters]);
  const [loaded, setLoaded] = useState<Loaded | null>(initial && { key, page: initial });
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  /** The next page on its way, dropped when the search changes. */
  const more = useRef<AbortController | null>(null);

  const isLoaded = loaded?.key === key;

  useEffect(() => {
    if (isLoaded) return;
    const controller = new AbortController();
    searchOffers({ query, cityId, filters }, controller.signal).then(
      (page) => {
        if (controller.signal.aborted) return;
        setLoaded({ key, page });
        setFailure(null);
        setMoreFailed(false);
      },
      (err) => {
        if (!controller.signal.aborted) setFailure({ key, message: messageOf(err) });
      },
    );
    return () => controller.abort();
  }, [isLoaded, key, query, cityId, filters, attempt]);

  useEffect(
    () => () => {
      more.current?.abort();
      more.current = null;
    },
    [key],
  );

  const loadMore = useCallback(async () => {
    const offset = isLoaded ? loaded.page.nextOffset : null;
    if (offset === null || more.current) return;
    const controller = new AbortController();
    more.current = controller;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const next = await searchOffers({ query, cityId, filters, offset }, controller.signal);
      if (controller.signal.aborted) return;
      setLoaded((current) => {
        if (current?.key !== key) return current;
        // Flyers can change between two pages, which may repeat an offer.
        const seen = new Set(current.page.offers.map(offerKey));
        const offers = [...current.page.offers, ...next.offers.filter((o) => !seen.has(offerKey(o)))];
        return { key, page: { ...next, offers } };
      });
    } catch {
      if (!controller.signal.aborted) setMoreFailed(true);
    } finally {
      if (more.current === controller) more.current = null;
      setLoadingMore(false);
    }
  }, [isLoaded, loaded, key, query, cityId, filters]);

  const error = !isLoaded && failure?.key === key ? failure.message : null;
  return {
    /** The last answer, also while a changed filter is loading. */
    page: loaded?.page ?? null,
    loading: !isLoaded && error === null,
    error,
    retry: () => {
      setFailure(null);
      setAttempt((n) => n + 1);
    },
    loadMore: () => void loadMore(),
    loadingMore,
    moreFailed,
  };
}
