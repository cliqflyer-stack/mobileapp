import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Where the signed-in session lives on the device.
 *
 * Only the refresh token and the public profile are persisted (Keychain / Keystore through
 * expo-secure-store). The short-lived access token stays in memory and is renewed from the
 * refresh token. SecureStore does not exist on web, where sessionStorage is used instead:
 * a development convenience, cleared when the tab closes.
 */

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: string;
  phone: string | null;
  avatarUrl: string | null;
  preferredCityId: string | null;
  /** False for an account that only signs in with Google. Missing in profiles stored by older versions. */
  hasPassword?: boolean;
}

export interface StoredSession {
  refreshToken: string;
  user: SessionUser;
}

const KEY = 'swippe.session.v1';
const REVOKE_KEY = 'swippe.pending-revoke.v1';
const MAX_PENDING_REVOKES = 5;

// Readable only while the device is unlocked and never copied to another device by a backup.
const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

let accessToken: string | null = null;
let accessTokenExpiresAt = 0;

// Bumped whenever the session is replaced or cleared. A token refresh that started under an
// older epoch must be discarded, or it could bring back a session the person just ended.
let epoch = 0;

export const getAccessToken = () => accessToken;
export const getSessionEpoch = () => epoch;
export const bumpSessionEpoch = () => {
  epoch += 1;
};

/** `expiresInSeconds` comes from the API; without it the token is assumed to be short-lived. */
export const setAccessToken = (token: string | null, expiresInSeconds?: number) => {
  accessToken = token;
  accessTokenExpiresAt = token && expiresInSeconds ? Date.now() + expiresInSeconds * 1000 : 0;
};

/** True when there is no access token, or it expires within `skewMs` (default 60 s). */
export const accessTokenNeedsRefresh = (skewMs = 60_000): boolean =>
  !accessToken || (accessTokenExpiresAt > 0 && Date.now() >= accessTokenExpiresAt - skewMs);

const webStorage = (): Storage | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

async function readRaw(key: string): Promise<string | null> {
  return Platform.OS === 'web' ? (webStorage()?.getItem(key) ?? null) : SecureStore.getItemAsync(key, SECURE_OPTIONS);
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') webStorage()?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value, SECURE_OPTIONS);
}

async function deleteRaw(key: string): Promise<void> {
  if (Platform.OS === 'web') webStorage()?.removeItem(key);
  else await SecureStore.deleteItemAsync(key, SECURE_OPTIONS);
}

export async function loadStoredSession(): Promise<StoredSession | null> {
  try {
    const raw = await readRaw(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    return typeof parsed?.refreshToken === 'string' && parsed.user?.id ? parsed : null;
  } catch {
    return null;
  }
}

export async function storeSession(session: StoredSession): Promise<void> {
  await writeRaw(KEY, JSON.stringify(session));
}

export async function clearStoredSession(): Promise<void> {
  epoch += 1;
  accessToken = null;
  accessTokenExpiresAt = 0;
  try {
    await deleteRaw(KEY);
  } catch {
    // Nothing stored.
  }
}

/**
 * Refresh tokens whose server-side revoke has not gone through yet (signed out while offline).
 * They are retried later so a signed-out device cannot leave a live session behind.
 */
async function loadPendingRevokes(): Promise<string[]> {
  try {
    const raw = await readRaw(REVOKE_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

async function savePendingRevokes(tokens: string[]): Promise<void> {
  try {
    if (tokens.length === 0) await deleteRaw(REVOKE_KEY);
    else await writeRaw(REVOKE_KEY, JSON.stringify(tokens.slice(-MAX_PENDING_REVOKES)));
  } catch {
    // Best effort: the refresh token also expires on its own.
  }
}

export async function queueRevoke(refreshToken: string): Promise<void> {
  const pending = await loadPendingRevokes();
  if (!pending.includes(refreshToken)) await savePendingRevokes([...pending, refreshToken]);
}

/** Calls `revoke` for every queued token and keeps only the ones that failed. */
export async function flushPendingRevokes(revoke: (refreshToken: string) => Promise<unknown>): Promise<void> {
  const pending = await loadPendingRevokes();
  if (pending.length === 0) return;
  const failed: string[] = [];
  for (const token of pending) {
    try {
      await revoke(token);
    } catch {
      failed.push(token);
    }
  }
  await savePendingRevokes(failed);
}
