import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '@/api/query';
import { bootstrap, needsSignup, useSession } from '@/auth/session';
import { Brand, Button, Text, colors } from '@/ui';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const status = useSession((s) => s.status);
  const user = useSession((s) => s.user);

  useEffect(() => {
    void bootstrap();
  }, []);

  const ready = fontsLoaded && status !== 'loading';
  useEffect(() => {
    if (ready) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  const signedIn = status === 'signedIn';
  const signup = signedIn && needsSignup(user);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        {status === 'offline' ? (
          <Offline />
        ) : (
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="login" />
            </Stack.Protected>
            <Stack.Protected guard={signup}>
              <Stack.Screen name="signup" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && !signup}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
          </Stack>
        )}
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** Shown when the app starts without internet: the stored session is kept for when it is back. */
function Offline() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32, backgroundColor: colors.bg }}>
      <Brand size={48} />
      <Text variant="heading" center>
        You are offline
      </Text>
      <Text muted center>
        KBK needs the internet to show kitchens and orders. Check your connection and try again.
      </Text>
      <Button title="Try again" icon="refresh-cw" onPress={() => void bootstrap()} />
    </View>
  );
}
