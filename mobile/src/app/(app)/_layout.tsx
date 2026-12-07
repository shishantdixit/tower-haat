import { Stack } from 'expo-router';
import { colors } from '@/ui';

/** Everything behind sign-in: the tabs, and screens that open on top of them. */
export default function AppLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
