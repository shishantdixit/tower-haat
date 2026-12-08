import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Alert, Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { useMyKitchen } from '@/api/hooks';
import { useDeliveryRequests, useItems, useOwnerOrders, useSetOpen } from '@/api/owner';
import { kitchenLink } from '@/lib/links';
import { todaysMenuMessage, whatsAppShareUrl } from '@/lib/whatsapp';
import { errorMessage } from '@/api/client';
import { NotificationsCard } from '@/components/notifications-card';
import { Tile, Tiles } from '@/components/tile';
import { Button, Callout, Card, Empty, KitchenArt, RoundButton, Row, Screen, Skeleton, Switch, Text, colors, radius } from '@/ui';

/** The kitchen owner's dashboard: open switch, today's orders, and everything to manage. */
export default function KitchenTab() {
  const kitchen = useMyKitchen();
  const k = kitchen.data;
  const active = k?.status === 'Active';
  const orders = useOwnerOrders('New', active && !!k?.orderingEnabled);
  const requests = useDeliveryRequests(!!k);
  const setOpen = useSetOpen();
  const items = useItems(!!k?.orderingEnabled);
  const asked = (requests.data ?? []).reduce((n, r) => n + r.count, 0);

  const shareMenu = async () => {
    if (!k) {
      return;
    }
    const text = todaysMenuMessage(k.name, items.data ?? [], kitchenLink(k.id));
    try {
      await Linking.openURL(whatsAppShareUrl(text));
    } catch {
      await Share.share({ message: text });
    }
  };

  if (kitchen.isPending) {
    return (
      <Screen>
        <Skeleton height={80} />
        <Skeleton height={120} />
      </Screen>
    );
  }
  if (!k) {
    return (
      <Screen>
        <Empty
          icon="chef-hat"
          title="Start your home kitchen"
          text="Cook, bake or make snacks at home? Neighbours can see your menu and order to their flat."
          action={<Button title="Start selling" onPress={() => router.push('/owner/register')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={kitchen.isRefetching || orders.isRefetching}
      onRefresh={() => {
        void kitchen.refetch();
        void orders.refetch();
        void requests.refetch();
      }}
    >
      <Row gap={14}>
        <View style={styles.thumb}>
          {k.photos[0] ? (
            <Image source={k.photos[0].url} style={{ width: '100%', height: '100%' }} />
          ) : (
            <KitchenArt name={k.name} initialSize={26} style={{ width: '100%', height: '100%' }} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="tiny" muted>
            MY KITCHEN
          </Text>
          <Text variant="title" numberOfLines={1}>
            {k.name}
          </Text>
          <Text variant="small" muted>
            {k.categoryName}
          </Text>
        </View>
        <RoundButton icon="eye" label="See my page" onPress={() => router.push(`/kitchens/${k.id}`)} />
      </Row>

      {k.status === 'Pending' ? (
        <Callout tone="amber" icon="clock" title="Waiting for approval">
          {`The KBK team will review your kitchen soon. Meanwhile, add photos${k.orderingEnabled ? ', your menu and the societies you deliver to' : ''}.`}
        </Callout>
      ) : k.status === 'Rejected' ? (
        <Callout
          tone="danger"
          icon="alert-triangle"
          title="Changes needed"
          action={<Button title="Edit and send again" size="small" kind="plain" onPress={() => router.push('/owner/details')} />}
        >
          {k.statusNote ?? ''}
        </Callout>
      ) : k.status === 'Deactivated' ? (
        <Callout tone="danger" icon="slash" title="Your kitchen is switched off">
          {`${k.statusNote ?? ''} Please contact the KBK team.`}
        </Callout>
      ) : null}

      {active ? (
        <Card tone={k.settings.isOpen ? 'green' : undefined} style={k.settings.isOpen ? { backgroundColor: colors.greenSoft } : undefined}>
          <Row gap={12}>
            <View style={{ flex: 1 }}>
              <Text variant="subheading">{k.settings.isOpen ? 'Taking orders' : 'Closed for orders'}</Text>
              <Text variant="small" muted>
                {k.settings.isOpen
                  ? k.isOpenNow
                    ? 'Customers can order from you now.'
                    : 'Outside your hours right now.'
                  : 'Customers see you as closed.'}
              </Text>
            </View>
            <Switch
              value={k.settings.isOpen}
              disabled={setOpen.isPending}
              label="Taking orders"
              onChange={(v) => setOpen.mutate(v, { onError: (e) => Alert.alert('Could not change', errorMessage(e)) })}
            />
          </Row>
        </Card>
      ) : null}

      {active && k.orderingEnabled && orders.data ? (
        <Row gap={10}>
          <Stat value={orders.data.counts.New} label="New" alert={orders.data.counts.New > 0} />
          <Stat value={orders.data.counts.Preparing} label="Cooking" />
          <Stat value={orders.data.counts.OutForDelivery} label="Delivering" />
        </Row>
      ) : null}

      {active && k.orderingEnabled ? (
        <Button title="Share today's menu on WhatsApp" icon="whatsapp" kind="green" disabled={items.isPending} onPress={() => void shareMenu()} />
      ) : null}

      {active ? <NotificationsCard what="new order alerts" /> : null}

      {k.status !== 'Deactivated' ? (
        <Tiles>
          {active && k.orderingEnabled ? <Tile icon="file-text" title="Orders" text="Accept and update" href="/owner/orders" /> : null}
          {active && k.orderingEnabled ? <Tile icon="package" title="Prep list" text="What to cook today" href="/owner/prep" /> : null}
          {k.orderingEnabled ? <Tile icon="list" title="Menu" text="Dishes and prices" href="/owner/menu" /> : null}
          {active && k.orderingEnabled ? <Tile icon="plus-square" title="Add an order" text="Taken on WhatsApp or a call" href="/owner/new-order" /> : null}
          <Tile icon="share-2" title="Share your kitchen" text="Menu for WhatsApp, link and QR" href="/owner/share" />
          <Tile
            icon="map"
            title="Delivery societies"
            text={`${k.deliveryAreas.length} ${k.deliveryAreas.length === 1 ? 'society' : 'societies'}`}
            badge={asked ? `${asked} asked` : undefined}
            href="/owner/areas"
          />
          <Tile icon="image" title="Photos" text={`${k.photos.length} added`} href="/owner/photos" />
          <Tile icon="clock" title="Hours and charges" text="When you deliver" href="/owner/settings" />
          <Tile icon="edit-2" title="Kitchen details" text="Name, UPI ID" href="/owner/details" />
        </Tiles>
      ) : null}
    </Screen>
  );
}

function Stat({ value, label, alert }: { value: number; label: string; alert?: boolean }) {
  return (
    <Pressable onPress={() => router.push('/owner/orders')} style={[styles.stat, alert && styles.statAlert]}>
      <Text variant="title" color={alert ? colors.danger : colors.text}>
        {value}
      </Text>
      <Text variant="small" weight="semibold" color={alert ? colors.danger : colors.muted}>
        {label}
      </Text>
    </Pressable>
  );
}


const styles = StyleSheet.create({
  thumb: { width: 60, height: 60, borderRadius: 16, overflow: 'hidden' },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  statAlert: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
});
