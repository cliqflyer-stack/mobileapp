import { useEffect, useState } from 'react';
import {
  cachedSearch,
  CatalogResults,
  MAX_SEARCH_LENGTH,
  MIN_SEARCH_LENGTH,
  searchCatalog,
} from '../services/searchApi';

/** How long typing has to pause before the API is asked. */
export const SEARCH_DEBOUNCE_MS = 300;

interface Answer {
  term: string;
  attempt: number;
  /** Null when the request failed. */
  results: CatalogResults | null;
}

/**
 * Searches the API as the person types. Requests wait for a pause in typing, and one that is
 * already out of date is cancelled, so an old answer can never replace a newer one.
 */
export function useHomeSearch(query: string) {
  const term = query.trim().replace(/\s+/g, ' ').slice(0, MAX_SEARCH_LENGTH).trim();
  const active = term.length >= MIN_SEARCH_LENGTH;
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const settle = (results: CatalogResults | null) => {
      if (!controller.signal.aborted) setAnswer({ term, attempt, results });
    };
    const timer = setTimeout(
      () => {
        searchCatalog(term, controller.signal).then(settle, () => settle(null));
      },
      cachedSearch(term) ? 0 : SEARCH_DEBOUNCE_MS,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, active, attempt]);

  const settled = active && answer?.term === term && answer.attempt === attempt;
  // While the next answer is on its way, the one for the text so far stays on screen.
  const related = answer && (term.startsWith(answer.term) || answer.term.startsWith(term));
  const results = settled ? answer.results : (cachedSearch(term) ?? (related ? answer.results : null));

  return {
    /** True once there is enough text to search for. */
    active,
    term,
    results,
    loading: active && !settled && !cachedSearch(term),
    failed: settled && answer.results === null,
    retry: () => setAttempt((n) => n + 1),
  };
}
