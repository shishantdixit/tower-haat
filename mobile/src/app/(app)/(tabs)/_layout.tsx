import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMyKitchen } from '@/api/hooks';
import { useSession } from '@/auth/session';
import { Icon, colors, fonts, type IconName } from '@/ui';

function icon(name: IconName) {
  return function TabIcon({ color }: { color: unknown }) {
    return <Icon name={name} size={23} color={String(color)} />;
  };
}

/** Home, Orders and Account for everyone; My kitchen for residents with a kitchen; Admin for admins. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const resident = useSession((s) => !!s.user?.profile);
  const admin = useSession((s) => !!s.user?.isPlatformAdmin);
  const kitchen = useMyKitchen();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? insets.bottom : insets.bottom + 6,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home'), href: resident ? undefined : null }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: icon('file-text'), href: resident ? undefined : null }} />
      <Tabs.Screen
        name="kitchen"
        options={{
          title: 'My kitchen',
          tabBarIcon: icon('chef-hat'),
          // Hidden only once it is known there is no kitchen, so links to it work while it loads.
          href: !resident || kitchen.data === null ? null : undefined,
        }}
      />
      <Tabs.Screen name="admin" options={{ title: 'Admin', tabBarIcon: icon('shield'), href: admin ? undefined : null }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
