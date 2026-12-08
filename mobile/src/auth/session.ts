import { create } from 'zustand';
import { ApiError, api, setTokenSource } from '../api/client';
import { tokenStore } from './token-store';
import type { AuthResponse, Me, OtpRequested, SaveProfileRequest } from '../api/types';

const REFRESH_KEY = 'kbk.refresh-token';

type Status = 'loading' | 'offline' | 'signedOut' | 'signedIn';

type SessionState = {
  status: Status;
  user: Me | null;
  accessToken: string | null;
  accessTokenExpiresAt: string | null;
};

/**
 * The signed-in person: a 30-minute access token in memory and a 60-day refresh token in the
 * phone's secure storage (Keychain / Keystore). The server rotates the refresh token on every use.
 */
export const useSession = create<SessionState>(() => ({
  status: 'loading',
  user: null,
  accessToken: null,
  accessTokenExpiresAt: null,
}));

let refreshing: Promise<boolean> | null = null;

async function adopt(response: AuthResponse): Promise<Me> {
  if (response.refreshToken) {
    await tokenStore.set(REFRESH_KEY, response.refreshToken);
  }
  useSession.setState({
    status: 'signedIn',
    user: response.user,
    accessToken: response.accessToken,
    accessTokenExpiresAt: response.accessTokenExpiresAt,
  });
  return response.user;
}

async function forget(): Promise<void> {
  await tokenStore.remove(REFRESH_KEY).catch(() => undefined);
  useSession.setState({ status: 'signedOut', user: null, accessToken: null, accessTokenExpiresAt: null });
}

/** Renews the session from the stored refresh token. Concurrent callers share one request. */
export function refresh(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = await tokenStore.get(REFRESH_KEY);
    if (!refreshToken) {
      await forget();
      return false;
    }
    try {
      await adopt(await api.post<AuthResponse>('/api/auth/refresh', { refreshToken }, { auth: false }));
      return true;
    } catch (error) {
      // Only a refused token ends the session; no network leaves it for later.
      if (error instanceof ApiError && error.status === 401) {
        await forget();
      } else if (useSession.getState().status === 'loading') {
        useSession.setState({ status: 'offline' });
      }
      return false;
    }
  })().finally(() => (refreshing = null));
  return refreshing;
}

setTokenSource({ accessToken: () => useSession.getState().accessToken, refresh });

/** On app start: resume the stored session, if any. */
export async function bootstrap(): Promise<void> {
  useSession.setState({ status: 'loading' });
  const stored = await tokenStore.get(REFRESH_KEY);
  if (!stored) {
    useSession.setState({ status: 'signedOut' });
    return;
  }
  await refresh();
}

export function requestOtp(phone: string): Promise<OtpRequested> {
  return api.post<OtpRequested>('/api/auth/otp', { phone }, { auth: false });
}

export async function verifyOtp(phone: string, code: string): Promise<Me> {
  return adopt(await api.post<AuthResponse>('/api/auth/verify', { phone, code }, { auth: false }));
}

export async function saveProfile(request: SaveProfileRequest): Promise<Me> {
  const response = await api.put<Omit<AuthResponse, 'refreshToken'>>('/api/me/profile', request);
  return adopt(response);
}

/** A token valid for at least another minute, for long-lived connections (SignalR). */
export async function freshAccessToken(): Promise<string | null> {
  const { accessTokenExpiresAt } = useSession.getState();
  if (accessTokenExpiresAt && Date.parse(accessTokenExpiresAt) - Date.now() < 60_000) {
    await refresh();
  }
  return useSession.getState().accessToken;
}

export async function logout(): Promise<void> {
  const refreshToken = await tokenStore.get(REFRESH_KEY);
  try {
    await api.post('/api/auth/logout', { refreshToken }, { auth: false });
  } finally {
    await forget();
  }
}

export async function deleteAccount(): Promise<void> {
  await api.delete('/api/me');
  await forget();
}

/** Where a signed-in person starts: sign-up until they have a flat, unless they are only an admin. */
export function needsSignup(user: Me | null): boolean {
  return !!user && !user.profile && !user.isPlatformAdmin;
}

/** Where to go after signing in, e.g. the kitchen whose link was opened from WhatsApp. */
export const useReturnTo = create<{ path: string | null; set: (path: string | null) => void }>((set) => ({
  path: null,
  set: (path) => set({ path }),
}));
