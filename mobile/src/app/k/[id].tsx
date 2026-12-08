import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, errorMessage } from '@/api/client';
import type { PublicKitchen } from '@/api/types';
import { needsSignup, useReturnTo, useSession } from '@/auth/session';
import { rupees, time12 } from '@/lib/format';
import { BackButton, Button, Callout, Card, KitchenArt, Pill, Row, Screen, Skeleton, Text, VegMark, colors, radius, shadow } from '@/ui';

/**
 * A kitchen's shared link (https://…/k/{id} or kbk://k/{id}), opened from WhatsApp. Signed-in residents
 * go to the full kitchen page; anyone else sees the kitchen and menu and signs in to order.
 */
export default function SharedKitchen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const status = useSession((s) => s.status);
  const user = useSession((s) => s.user);
  const kitchen = useQuery({
    queryKey: ['public-kitchen', id],
    queryFn: () => api.get<PublicKitchen>(`/api/public/kitchens/${id}`, { auth: false }),
    enabled: status !== 'signedIn',
  });
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  if (status === 'signedIn' && !needsSignup(user)) {
    return <Redirect href={`/kitchens/${id}`} />;
  }
  if (kitchen.isPending) {
    return (
      <Screen title="Kitchen" back>
        <Skeleton height={240} />
      </Screen>
    );
  }
  if (kitchen.isError) {
    return (
      <Screen title="Kitchen" back>
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(kitchen.error)}
        </Callout>
      </Screen>
    );
  }

  const k = kitchen.data;
  const signIn = () => {
    useReturnTo.getState().set(`/kitchens/${k.id}`);
    router.push('/login');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}>
        <View style={{ height: 240 }}>
          {k.photoUrls[0] ? (
            <Image source={k.photoUrls[0]} style={{ width, height: 240 }} contentFit="cover" />
          ) : (
            <KitchenArt name={k.name} initialSize={64} style={{ width, height: 240 }} />
          )}
          <View style={{ position: 'absolute', top: insets.top + 8, left: 12 }}>
            <BackButton floating />
          </View>
        </View>
        <View style={{ paddingHorizontal: 16, gap: 16 }}>
          <Card style={[styles.info, shadow.md]}>
            <Text variant="title">{k.name}</Text>
            <Text variant="small" muted>
              {k.categoryName} · {k.homeSocietyName} · {k.opensAt === k.closesAt ? 'Open all day' : `${time12(k.opensAt)} – ${time12(k.closesAt)}`}
            </Text>
            {k.description ? (
              <Text variant="small" muted>
                {k.description}
              </Text>
            ) : null}
            <Text variant="small" weight="semibold">
              Delivers to {k.deliverySocieties.join(', ')}
            </Text>
          </Card>
          {k.items.length ? <Text variant="heading">Menu</Text> : null}
          {k.items.map((item) => (
            <Row key={item.id} gap={12} style={styles.dish}>
              <View style={{ flex: 1, gap: 3 }}>
                <VegMark isVeg={item.isVeg} />
                <Text weight="bold">{item.name}</Text>
                <Text weight="semibold">{rupees(item.price)}</Text>
                {item.isSoldOut ? <Pill tone="danger">Sold out today</Pill> : null}
              </View>
              {item.photoUrl ? <Image source={item.photoUrl} style={styles.photo} contentFit="cover" /> : null}
            </Row>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Sign in to order" size="large" onPress={signIn} />
        <Text variant="tiny" muted center style={{ marginTop: 6 }}>
          One-time sign-in with your mobile number
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  info: { marginTop: -28, gap: 6, borderRadius: radius.xl },
  dish: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, alignItems: 'flex-start' },
  photo: { width: 96, height: 84, borderRadius: 12 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
});
