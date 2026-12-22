import { api, AuthPayload } from './http';
import { SessionUser } from './session';

/** Proof that the account belongs to whoever holds the phone. */
export type AccountProof = { password: string } | { googleIdToken: string };

export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api<AuthPayload>('/api/v1/auth/register', { method: 'POST', body: data, auth: false }),

  login: (data: { email: string; password: string }) =>
    api<AuthPayload>('/api/v1/auth/login', { method: 'POST', body: data, auth: false }),

  google: (idToken: string) =>
    api<AuthPayload>('/api/v1/auth/google', { method: 'POST', body: { idToken }, auth: false }),

  logout: (refreshToken: string) =>
    api<null>('/api/v1/auth/logout', { method: 'POST', body: { refreshToken }, auth: false }),

  forgotPassword: (email: string) =>
    api<{ success: boolean; message: string }>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: { email },
      auth: false,
    }),

  resetPassword: (token: string, password: string) =>
    api<{ success: boolean }>('/api/v1/auth/reset-password', {
      method: 'POST',
      body: { token, password },
      auth: false,
    }),

  setCity: (cityId: string) =>
    api<{ success: boolean; user: SessionUser }>('/api/v1/auth/me/location', {
      method: 'PATCH',
      body: { cityId },
    }),

  /** Permanent. Everything saved with the account goes with it. */
  deleteAccount: (proof: AccountProof) => api<null>('/api/v1/auth/me/delete', { method: 'POST', body: proof }),
};
