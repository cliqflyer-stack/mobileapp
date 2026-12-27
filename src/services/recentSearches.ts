import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * What the shopper searched for, newest first. It stays on this device, is never sent anywhere,
 * and is forgotten when it is cleared and on sign-out.
 */
const KEY = 'swippe:pref:recent-searches';
const MAX_RECENT = 10;

let recent: readonly string[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: readonly string[]) {
  recent = next;
  listeners.forEach((listener) => listener());
}

async function save() {
  try {
    if (recent.length === 0) await AsyncStorage.removeItem(KEY);
    else await AsyncStorage.setItem(KEY, JSON.stringify(recent));
  } catch {
    // The list still applies until the app closes.
  }
}

/** Reads the stored searches once. */
export function loadRecentSearches(): Promise<void> {
  loading ??= (async () => {
    try {
      const stored: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
      if (Array.isArray(stored)) set(stored.filter((s): s is string => typeof s === 'string').slice(0, MAX_RECENT));
    } catch {
      // Unreadable: start with none.
    }
  })();
  return loading;
}

export async function addRecentSearch(query: string): Promise<void> {
  await loadRecentSearches();
  const same = query.toLowerCase();
  set([query, ...recent.filter((s) => s.toLowerCase() !== same)].slice(0, MAX_RECENT));
  await save();
}

export async function removeRecentSearch(query: string): Promise<void> {
  await loadRecentSearches();
  set(recent.filter((s) => s !== query));
  await save();
}

export async function clearRecentSearches(): Promise<void> {
  await loadRecentSearches();
  set([]);
  await save();
}

export const getRecentSearches = () => recent;

export function subscribeRecentSearches(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
