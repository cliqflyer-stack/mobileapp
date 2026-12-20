import AsyncStorage from '@react-native-async-storage/async-storage';
import { ENV } from '../config/env';

/**
 * Stale-while-revalidate cache for public, non-personal API responses
 * (flyers, deals, products). Never cache anything user-specific here.
 *
 * Layers: in-memory Map (instant) -> AsyncStorage (survives restarts) -> network.
 * All keys share the `swippe:v1:` prefix so they can be cleared in one sweep
 * (e.g. on sign-out or when the response shape changes — bump the version).
 */

const KEY_PREFIX = 'swippe:v1:';
const REQUEST_TIMEOUT_MS = 4000;
const MAX_ATTEMPTS = 2;
const BACKOFF_BASE_MS = 400;

interface Entry<T> {
  savedAt: number;
  data: T;
}

export interface CachedFetchOptions<T> {
  /** Entries younger than this are returned without hitting the network. */
  ttlMs: number;
  /** Entries older than this are discarded even when offline. */
  maxStaleMs?: number;
  /** Called with fresh data when a background revalidation succeeds. */
  onRevalidate?: (data: T) => void;
  /** Skips the cached copy and throws if the network fails, for a refresh the user asked for. */
  forceRefresh?: boolean;
}

const memory = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function readEntry<T>(key: string): Promise<Entry<T> | null> {
  const hit = memory.get(key) as Entry<T> | undefined;
  if (hit) return hit;
  try {
    const raw = await AsyncStorage.getItem(KEY_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Entry<T>;
    if (typeof parsed?.savedAt !== 'number') return null;
    memory.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

async function writeEntry<T>(key: string, data: T): Promise<void> {
  const entry: Entry<T> = { savedAt: Date.now(), data };
  memory.set(key, entry);
  try {
    await AsyncStorage.setItem(KEY_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Storage full or unavailable: memory cache still works.
  }
}

async function fetchJsonOnce<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${ENV.API_BASE_URL}${path}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchJsonWithRetry<T>(path: string): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      return await fetchJsonOnce<T>(path);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_ATTEMPTS - 1) await sleep(BACKOFF_BASE_MS * 2 ** attempt);
    }
  }
  throw lastError;
}

/** Network fetch + cache write, de-duplicated per key. */
function refresh<T>(key: string, path: string): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = fetchJsonWithRetry<T>(path)
    .then(async (data) => {
      await writeEntry(key, data);
      return data;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/**
 * GET `path` as JSON with stale-while-revalidate semantics.
 *  - fresh cache  -> returned immediately, no network
 *  - stale cache  -> returned immediately, refreshed in the background
 *  - no cache     -> network (with retry); throws if it fails so callers can fall back
 *  - forceRefresh -> network, whatever is cached; a failure leaves the cached copy in place
 */
export async function cachedJson<T>(
  key: string,
  path: string,
  { ttlMs, maxStaleMs = 24 * 60 * 60 * 1000, onRevalidate, forceRefresh }: CachedFetchOptions<T>
): Promise<T> {
  if (forceRefresh) return refresh<T>(key, path);

  const entry = await readEntry<T>(key);
  const age = entry ? Date.now() - entry.savedAt : Infinity;

  if (entry && age <= maxStaleMs) {
    if (age > ttlMs) {
      refresh<T>(key, path)
        .then((fresh) => onRevalidate?.(fresh))
        .catch(() => {
          // Offline or server error: keep serving the stale copy.
        });
    }
    return entry.data;
  }

  return refresh<T>(key, path);
}

/** Remove every cached API response (call on sign-out or schema changes). */
export async function clearApiCache(): Promise<void> {
  memory.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(KEY_PREFIX)));
  } catch {
    // Nothing to clear.
  }
}
