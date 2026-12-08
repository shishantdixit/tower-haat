import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useOwnerOrders } from '@/api/owner';
import { errorMessage } from '@/api/client';
import type { OwnerOrderTab } from '@/api/types';
import { istDayDateTime, istTime, rupees } from '@/lib/format';
import { minutesLeft, paymentLabel, statusLabel } from '@/lib/orders';
import { Button, Callout, Card, Chip, Empty, Pill, Row, Screen, Skeleton, Text } from '@/ui';

const TABS: { tab: OwnerOrderTab; label: string }[] = [
  { tab: 'New', label: 'New' },
  { tab: 'Preparing', label: 'Cooking' },
  { tab: 'OutForDelivery', label: 'Delivering' },
  { tab: 'Done', label: 'Done' },
];

/** B-05: orders by stage; new ones need accepting within 30 minutes. */
export default function OwnerOrders() {
  const [tab, setTab] = useState<OwnerOrderTab>('New');
  const orders = useOwnerOrders(tab);
  const counts = orders.data?.counts;

  return (
    <Screen
      title="Orders"
      back
      right={<Button title="Add order" icon="plus" size="small" onPress={() => router.push('/owner/new-order')} />}
      refreshing={orders.isRefetching}
      onRefresh={() => void orders.refetch()}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {TABS.map((t) => (
          <Chip
            key={t.tab}
            label={counts?.[t.tab] ? `${t.label} · ${counts[t.tab]}` : t.label}
            on={tab === t.tab}
            onPress={() => setTab(t.tab)}
          />
        ))}
      </ScrollView>

      <Button title="Prep list: what to cook today" icon="package" kind="plain" size="small" onPress={() => router.push('/owner/prep')} />

      {orders.isPending ? (
        <Skeleton height={140} />
      ) : orders.isError ? (
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(orders.error)}
        </Callout>
      ) : orders.data.orders.length === 0 ? (
        <Empty
          icon="file-text"
          title={tab === 'New' ? 'No new orders' : 'Nothing here'}
          text={tab === 'New' ? 'New orders appear here, with a notification, as they come in.' : undefined}
        />
      ) : (
        orders.data.orders.map((o) => (
          <Card key={o.id} tone={o.status === 'Placed' ? 'green' : undefined} onPress={() => router.push(`/owner/order/${o.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text weight="extrabold">
                #{o.orderNo} · {o.customerName}
              </Text>
              <Text weight="extrabold">{rupees(o.total)}</Text>
            </Row>
            <Text variant="small" muted>
              Tower {o.tower}, Flat {o.flat} · {o.societyName} · {istTime(o.placedAt)}
            </Text>
            <Text style={{ marginVertical: 8 }}>{o.itemsText}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <Pill>{paymentLabel(o.paymentMethod, o.paymentStatus, 'owner')}</Pill>
              {o.source !== 'App' ? (
                <Pill icon={o.source === 'WhatsApp' ? 'whatsapp' : 'phone'}>{o.source === 'Phone' ? 'Call' : o.source}</Pill>
              ) : null}
              {o.preferredTime ? (
                <Pill tone="primary" icon="clock">
                  {`For ${istDayDateTime(o.preferredTime)}`}
                </Pill>
              ) : null}
              {o.status === 'Placed' ? (
                <Pill tone="danger">{`Accept within ${minutesLeft(o.expiresAt)} min`}</Pill>
              ) : tab === 'Done' ? (
                <Pill tone={o.status === 'Delivered' ? 'green' : 'neutral'}>{statusLabel(o.status, 'owner')}</Pill>
              ) : null}
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
