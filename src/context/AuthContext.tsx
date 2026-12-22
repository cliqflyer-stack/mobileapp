import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { ENV } from '../config/env';
import { AccountProof, authApi } from '../services/authApi';
import { clearRecentSearches } from '../services/recentSearches';
import { ApiError, AuthPayload, ensureFreshSession, refreshSession, setSessionLostListener } from '../services/http';
import {
  bumpSessionEpoch,
  clearStoredSession,
  flushPendingRevokes,
  loadStoredSession,
  queueRevoke,
  SessionUser,
  setAccessToken,
  storeSession,
} from '../services/session';

// Lets the browser-based Google flow hand control back to the app on web.
WebBrowser.maybeCompleteAuthSession();

type Status = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: Status;
  user: SessionUser | null;
  /** True after the server ended the session (as opposed to the person signing out). */
  sessionExpired: boolean;
  /** False until a Google client ID is configured for this platform. */
  googleAvailable: boolean;
  signInWithEmail: (email: string, password: string) => Promise<SessionUser>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<SessionUser>;
  /** Resolves null when the person closes the Google sheet without choosing an account. */
  signInWithGoogle: () => Promise<SessionUser | null>;
  signOut: () => Promise<void>;
  /** Asks for a fresh Google sign-in without changing the session. Null when it is closed. */
  confirmWithGoogle: () => Promise<AccountProof | null>;
  /** Permanent. Throws an ApiError, and changes nothing here, when the server refuses. */
  deleteAccount: (proof: AccountProof) => Promise<void>;
  updateUser: (user: SessionUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// expo-auth-session throws when the current platform's client ID is empty, so hand it a
// placeholder and report `googleAvailable: false` instead.
const PLACEHOLDER = 'not-configured';
const googleClientIdForPlatform =
  Platform.OS === 'ios'
    ? ENV.GOOGLE_IOS_CLIENT_ID
    : Platform.OS === 'android'
      ? ENV.GOOGLE_ANDROID_CLIENT_ID
      : ENV.GOOGLE_WEB_CLIENT_ID;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const [, , promptGoogle] = Google.useIdTokenAuthRequest({
    iosClientId: ENV.GOOGLE_IOS_CLIENT_ID || PLACEHOLDER,
    androidClientId: ENV.GOOGLE_ANDROID_CLIENT_ID || PLACEHOLDER,
    webClientId: ENV.GOOGLE_WEB_CLIENT_ID || PLACEHOLDER,
  });
  const googleAvailable = Boolean(googleClientIdForPlatform);

  const accept = useCallback(async (payload: AuthPayload) => {
    // Invalidate any refresh that started for the previous session before storing this one.
    bumpSessionEpoch();
    setAccessToken(payload.token, payload.expiresIn);
    await storeSession({ refreshToken: payload.refreshToken, user: payload.user });
    setUser(payload.user);
    setSessionExpired(false);
    setStatus('signedIn');
    return payload.user;
  }, []);

  // Restore the previous session. The stored profile is used right away so the app opens
  // without waiting on the network; the refresh runs behind it and signs out only if the
  // server rejects the session.
  useEffect(() => {
    let active = true;
    setSessionLostListener(() => {
      setUser(null);
      setSessionExpired(true);
      setStatus('signedOut');
    });
    // Retry any sign-out that could not reach the server last time.
    flushPendingRevokes((token) => authApi.logout(token)).catch(() => undefined);
    loadStoredSession().then((stored) => {
      if (!active) return;
      if (!stored) {
        setStatus('signedOut');
        return;
      }
      setUser(stored.user);
      setStatus('signedIn');
      refreshSession()
        .then(async () => {
          const fresh = await loadStoredSession();
          if (active && fresh) setUser(fresh.user);
        })
        .catch(() => {
          // Offline: stay signed in with the stored profile.
        });
    });
    return () => {
      active = false;
      setSessionLostListener(null);
    };
  }, []);

  // Coming back to the app after a while: renew the access token now so the first screen that
  // needs it does not start with a 401. Errors (offline) are ignored; the next request retries.
  useEffect(() => {
    if (status !== 'signedIn') return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') ensureFreshSession().catch(() => undefined);
    });
    return () => sub.remove();
  }, [status]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => accept(await authApi.login({ email: email.trim(), password })),
    [accept],
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) =>
      accept(await authApi.register({ name: name.trim(), email: email.trim(), password })),
    [accept],
  );

  const askGoogle = useCallback(async (): Promise<string | null> => {
    if (!googleAvailable) {
      throw new ApiError('Google sign-in is not available yet.', 0, 'GOOGLE_NOT_CONFIGURED');
    }
    const result = await promptGoogle();
    if (result.type !== 'success') return null;
    const idToken = result.params?.id_token;
    if (!idToken) throw new ApiError('Google sign-in failed. Please try again.', 0, 'GOOGLE_FAILED');
    return idToken;
  }, [googleAvailable, promptGoogle]);

  const signInWithGoogle = useCallback(async () => {
    const idToken = await askGoogle();
    return idToken === null ? null : accept(await authApi.google(idToken));
  }, [accept, askGoogle]);

  const confirmWithGoogle = useCallback(async () => {
    const googleIdToken = await askGoogle();
    return googleIdToken === null ? null : { googleIdToken };
  }, [askGoogle]);

  /** Lists, watches and searches of the account leave the device with it (see their stores). */
  const forgetAccount = useCallback(async () => {
    await clearStoredSession();
    // The next person on this phone must not see what this one searched for.
    await clearRecentSearches();
    setUser(null);
    setSessionExpired(false);
    setStatus('signedOut');
  }, []);

  const signOut = useCallback(async () => {
    const stored = await loadStoredSession();
    // Queue the revoke first so it survives a crash or no connection, then sign the device out.
    if (stored) await queueRevoke(stored.refreshToken);
    await forgetAccount();
    // Revoke on the server too, best effort: the device is already signed out and the queue retries.
    flushPendingRevokes((token) => authApi.logout(token)).catch(() => undefined);
  }, [forgetAccount]);

  const deleteAccount = useCallback(
    async (proof: AccountProof) => {
      await authApi.deleteAccount(proof);
      await forgetAccount();
    },
    [forgetAccount],
  );

  const updateUser = useCallback((next: SessionUser) => {
    setUser(next);
    loadStoredSession().then((stored) => {
      if (stored) storeSession({ ...stored, user: next });
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      sessionExpired,
      googleAvailable,
      signInWithEmail,
      registerWithEmail,
      signInWithGoogle,
      signOut,
      confirmWithGoogle,
      deleteAccount,
      updateUser,
    }),
    [
      status,
      user,
      sessionExpired,
      googleAvailable,
      signInWithEmail,
      registerWithEmail,
      signInWithGoogle,
      signOut,
      confirmWithGoogle,
      deleteAccount,
      updateUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
