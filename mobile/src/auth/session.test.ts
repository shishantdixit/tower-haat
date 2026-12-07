import * as SecureStore from 'expo-secure-store';
import { bootstrap, logout, needsSignup, refresh, useSession, verifyOtp } from './session';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
  };
});

const user = { id: 'u1', phone: '+919820000001', name: 'Ravi', isPlatformAdmin: false, profile: null };

function reply(status: number, body?: unknown) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
    json: async () => body,
  } as Response);
}

describe('session', () => {
  const fetchMock = jest.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock;
  });

  it('keeps the refresh token in secure storage and sends the app header', async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, { accessToken: 'a1', accessTokenExpiresAt: '2099-01-01T00:00:00Z', user, refreshToken: 'r1' }),
    );

    await verifyOtp('9820000001', '123456');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers['X-KBK-Client']).toBe('app');
    expect(await SecureStore.getItemAsync('kbk.refresh-token')).toBe('r1');
    expect(useSession.getState()).toMatchObject({ status: 'signedIn', accessToken: 'a1' });
  });

  it('resumes on start and rotates the token', async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, { accessToken: 'a2', accessTokenExpiresAt: '2099-01-01T00:00:00Z', user, refreshToken: 'r2' }),
    );

    await bootstrap();

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ refreshToken: 'r1' });
    expect(await SecureStore.getItemAsync('kbk.refresh-token')).toBe('r2');
    expect(useSession.getState().accessToken).toBe('a2');
  });

  it('stays signed in when offline, and signs out only when the token is refused', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    expect(await refresh()).toBe(false);
    expect(useSession.getState().status).toBe('signedIn');

    fetchMock.mockReturnValueOnce(reply(401, { detail: 'Please sign in again.' }));
    expect(await refresh()).toBe(false);
    expect(useSession.getState().status).toBe('signedOut');
    expect(await SecureStore.getItemAsync('kbk.refresh-token')).toBeNull();
  });

  it('forgets the session on logout even if the server cannot be reached', async () => {
    await SecureStore.setItemAsync('kbk.refresh-token', 'r3');
    useSession.setState({ status: 'signedIn', user, accessToken: 'a3' });
    fetchMock.mockRejectedValueOnce(new Error('network'));

    await expect(logout()).rejects.toThrow();

    expect(useSession.getState().status).toBe('signedOut');
    expect(await SecureStore.getItemAsync('kbk.refresh-token')).toBeNull();
  });

  it('sends residents without a flat to sign-up, but not admins', () => {
    expect(needsSignup(user)).toBe(true);
    expect(needsSignup({ ...user, isPlatformAdmin: true })).toBe(false);
  });
});
