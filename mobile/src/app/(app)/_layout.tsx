import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { refreshPush } from '@/notifications/push';
import { colors } from '@/ui';

/** Everything behind sign-in: the tabs, and screens that open on top of them. */
export default function AppLayout() {
  // A phone that already allowed notifications is registered for whoever signed in.
  useEffect(() => {
    void refreshPush().catch(() => undefined);
  }, []);
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
