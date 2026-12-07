import { router } from 'expo-router';
import { openNotificationUrl } from './realtime';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-notifications', () => ({}));
jest.mock('@/auth/session', () => ({ useSession: jest.fn(), freshAccessToken: jest.fn() }));
jest.mock('@/api/client', () => ({ API_URL: 'https://example.com' }));

describe('notification links', () => {
  it('opens app screens and ignores anything else', () => {
    openNotificationUrl('/owner/order/abc');
    openNotificationUrl('https://evil.example.com');
    openNotificationUrl(undefined);
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/owner/order/abc');
  });
});
