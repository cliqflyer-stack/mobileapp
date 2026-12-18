import { useEffect, useSyncExternalStore } from 'react';
import { getRecentSearches, loadRecentSearches, subscribeRecentSearches } from '../services/recentSearches';

/** The searches kept on this device, newest first. */
export function useRecentSearches(): readonly string[] {
  useEffect(() => {
    void loadRecentSearches();
  }, []);
  return useSyncExternalStore(subscribeRecentSearches, getRecentSearches, getRecentSearches);
}
