import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { NewOrderBanner } from '@/components/new-order-banner';
import { refreshPush } from '@/notifications/push';
import { useRealtime } from '@/realtime/realtime';
import { colors } from '@/ui';

/** Everything behind sign-in: the tabs, screens that open on top of them, and live order updates. */
export default function AppLayout() {
  useRealtime();
  // A phone that already allowed notifications is registered for whoever signed in.
  useEffect(() => {
    void refreshPush().catch(() => undefined);
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      <NewOrderBanner />
    </View>
  );
}
