import { ENV } from '../config/env';
import {
  accessTokenNeedsRefresh,
  clearStoredSession,
  getAccessToken,
  getSessionEpoch,
  loadStoredSession,
  setAccessToken,
  SessionUser,
  storeSession,
} from './session';

const REQUEST_TIMEOUT_MS = 15_000;

/** An API failure with a message that is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface AuthPayload {
  success: boolean;
  user: SessionUser;
  token: string;
  refreshToken: string;
  expiresIn: number;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Send the access token and renew it once on 401. Default true. */
  auth?: boolean;
  /** Cancels the request, for example when what was asked for is out of date. */
  signal?: AbortSignal;
}

const NETWORK_MESSAGE = "We can't reach the server. Check your connection and try again.";

/** Reads both error shapes: `{ error: "text" }` (older routes) and `{ error: { code, message } }`. */
function toApiError(status: number, body: unknown): ApiError {
  const err = (body as { error?: unknown } | null)?.error;
  if (typeof err === 'string') return new ApiError(err, status, 'ERROR');
  if (err && typeof err === 'object') {
    const { code, message } = err as { code?: string; message?: string };
    return new ApiError(message || 'Something went wrong. Please try again.', status, code || 'ERROR');
  }
  if (status === 429) return new ApiError('Too many attempts. Please wait a moment and try again.', 429, 'RATE_LIMITED');
  return new ApiError('Something went wrong. Please try again.', status, 'ERROR');
}

async function send(path: string, { method = 'GET', body, auth = true, signal }: RequestOptions, token: string | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  if (signal?.aborted) abort();
  try {
    return await fetch(`${ENV.API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0, 'NETWORK');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

type SessionLostListener = () => void;
let onSessionLost: SessionLostListener | null = null;
let refreshing: Promise<boolean> | null = null;

/** The auth context registers here to be told when a session can no longer be renewed. */
export function setSessionLostListener(listener: SessionLostListener | null) {
  onSessionLost = listener;
}

/**
 * Exchanges the stored refresh token for a new pair. One call is shared by every request that
 * hits a 401 at the same time, because refresh tokens are single-use. Returns false only when
 * there is nothing to refresh or the server rejected the session; a network failure, a rate
 * limit or a server error throws and keeps the session for next time.
 */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const stored = await loadStoredSession();
    if (!stored) return false;
    const startedAt = getSessionEpoch();
    const res = await send('/api/v1/auth/refresh', { method: 'POST', body: { refreshToken: stored.refreshToken }, auth: false }, null);
    const body = await readBody(res);
    // The person signed out or signed in as someone else while this was in flight: drop the reply.
    if (getSessionEpoch() !== startedAt) return false;
    if (res.status === 401 || res.status === 400) {
      await clearStoredSession();
      onSessionLost?.();
      return false;
    }
    if (!res.ok) throw toApiError(res.status, body);
    const data = body as AuthPayload;
    setAccessToken(data.token, data.expiresIn);
    await storeSession({ refreshToken: data.refreshToken, user: data.user });
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * Renews the access token ahead of time when it is missing or about to expire. Used on app
 * foreground and before authenticated requests so most calls never see a 401 at all.
 * Resolves false when there is no session or it was rejected; throws on network trouble.
 */
export async function ensureFreshSession(): Promise<boolean> {
  if (!accessTokenNeedsRefresh()) return true;
  return refreshSession();
}

/** JSON request to the API. Throws ApiError with a user-safe message on any failure. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  // A token about to expire is renewed first. If that fails (offline), the request still goes
  // out with what we have and the 401 path below decides what to do.
  if (auth && getAccessToken() && accessTokenNeedsRefresh()) await refreshSession().catch(() => false);
  let res = await send(path, options, getAccessToken());

  if (res.status === 401 && auth && (await refreshSession().catch(() => false))) {
    res = await send(path, options, getAccessToken());
  }

  const body = await readBody(res);
  if (!res.ok) throw toApiError(res.status, body);
  return body as T;
}
