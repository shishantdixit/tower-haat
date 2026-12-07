import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { api } from '@/api/client';

/** Expo Services project id, set by `eas init`; push needs it to get a token. */
const projectId: string | undefined =
  (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? Constants.easConfig?.projectId;

/** Push works on a real phone of a build linked to an Expo project. */
export const pushSupported = Device.isDevice && !!projectId;

type PushState = { permission: Notifications.PermissionStatus | 'unknown'; token: string | null };

export const usePush = create<PushState>(() => ({ permission: 'unknown', token: null }));

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'Orders',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#E4572E',
      sound: 'default',
    });
  }
}

/** Reads the permission without asking; registers this phone if it was already allowed. */
export async function refreshPush(): Promise<void> {
  if (!pushSupported) {
    return;
  }
  await ensureChannel();
  const { status } = await Notifications.getPermissionsAsync();
  usePush.setState({ permission: status });
  if (status === 'granted') {
    await register().catch(() => undefined);
  }
}

/** Asks for permission and registers this phone for the signed-in user's notifications. */
export async function enablePush(): Promise<boolean> {
  if (!pushSupported) {
    return false;
  }
  await ensureChannel();
  const { status } = await Notifications.requestPermissionsAsync();
  usePush.setState({ permission: status });
  if (status !== 'granted') {
    return false;
  }
  await register();
  return true;
}

async function register(): Promise<void> {
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.post('/api/push/devices', { token, platform: Platform.OS });
  usePush.setState({ token });
}

/** On sign-out: this phone stops getting the user's notifications. Call while still signed in. */
export async function forgetPushDevice(): Promise<void> {
  const { token } = usePush.getState();
  if (!token) {
    return;
  }
  await api.post('/api/push/devices/remove', { token }).catch(() => undefined);
  usePush.setState({ token: null });
}
