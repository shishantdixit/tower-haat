import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { useMyKitchen } from '@/api/hooks';
import { logout, useSession } from '@/auth/session';
import { formatPhone } from '@/lib/format';
import { NotificationsCard } from '@/components/notifications-card';
import { forgetPushDevice } from '@/notifications/push';
import { Card, Icon, MenuList, MenuRow, Row, Screen, Text, colors } from '@/ui';

/** Who is signed in, where orders go, the kitchen, legal pages and sign-out. */
export default function Account() {
  const user = useSession((s) => s.user);
  const kitchen = useMyKitchen();
  const profile = user?.profile;

  const confirmLogout = () =>
    Alert.alert('Sign out?', 'You can sign in again with your mobile number.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void forgetPushDevice().then(logout).catch(() => undefined) },
    ]);

  return (
    <Screen>
      <Text variant="title">Account</Text>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primarySoft,
          }}
        >
          <Text variant="title" color={colors.primary}>
            {(user?.name ?? '·').trim().charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="heading">{user?.name || 'Welcome'}</Text>
          <Text variant="small" muted>
            {formatPhone(user?.phone ?? '')}
          </Text>
          {profile ? (
            <Row gap={4} style={{ marginTop: 2 }}>
              <Icon name="map-pin" size={13} color={colors.muted} />
              <Text variant="small" muted numberOfLines={1} style={{ flex: 1 }}>
                Tower {profile.tower}, Flat {profile.flat} · {profile.societyName}
              </Text>
            </Row>
          ) : null}
        </View>
      </Card>


      <NotificationsCard />

      <MenuList>
        {profile ? (
          <>
            <MenuRow icon="edit-2" title="Edit profile" subtitle="Name, tower and flat" onPress={() => router.push('/profile')} />
            <MenuRow
              icon="file-text"
              title="Your orders"
              subtitle="Track, pay and see past orders"
              onPress={() => router.push('/orders')}
            />
            <MenuRow
              icon="chef-hat"
              title={kitchen.data ? kitchen.data.name : 'Start your home kitchen'}
              subtitle={kitchen.data ? 'Manage your kitchen' : 'Cook at home and earn'}
              onPress={() => router.push(kitchen.data ? '/kitchen' : '/owner/register')}
              last={!user?.isPlatformAdmin}
            />
          </>
        ) : null}
        {user?.isPlatformAdmin ? (
          <MenuRow icon="shield" title="Admin" subtitle="Societies, approvals, backups" onPress={() => router.push('/admin')} last />
        ) : null}
      </MenuList>

      <MenuList>
        <MenuRow icon="file" title="Terms of use" onPress={() => router.push('/legal/terms')} />
        <MenuRow icon="lock" title="Privacy notice" onPress={() => router.push('/legal/privacy')} />
        <MenuRow icon="log-out" title="Sign out" danger onPress={confirmLogout} last />
      </MenuList>

      <Text variant="tiny" color={colors.faint} center>
        KBK · Khana Banao Kamao
      </Text>
    </Screen>
  );
}
