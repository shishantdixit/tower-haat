import { router } from 'expo-router';
import { View } from 'react-native';
import { useMyOrders } from '@/api/customer';
import { errorMessage } from '@/api/client';
import type { OrderSummary } from '@/api/types';
import { istDateTime, rupees } from '@/lib/format';
import { isOpen, statusLabel } from '@/lib/orders';
import { Button, Callout, Card, Empty, Icon, KitchenArt, Pill, Row, Screen, SectionTitle, Skeleton, Text, colors } from '@/ui';

const needsPayment = (o: OrderSummary) =>
  o.paymentMethod === 'Upi' &&
  (o.paymentStatus === 'Pending' || o.paymentStatus === 'Disputed') &&
  o.status !== 'Placed' &&
  (isOpen(o.status) || o.status === 'Delivered');

/** The customer's orders: the ones on their way first, then past ones. */
export default function Orders() {
  const orders = useMyOrders();
  const list = orders.data ?? [];
  const active = list.filter((o) => isOpen(o.status));
  const past = list.filter((o) => !isOpen(o.status));

  return (
    <Screen refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <Text variant="title">Your orders</Text>
      {orders.isPending ? (
        <>
          <Skeleton height={130} />
          <Skeleton height={130} />
        </>
      ) : orders.isError ? (
        <Callout tone="danger" icon="wifi-off" title="Could not load your orders">
          {errorMessage(orders.error)}
        </Callout>
      ) : list.length === 0 ? (
        <Empty
          icon="file-text"
          title="No orders yet"
          text="Your neighbours are cooking. Find something you’ll love."
          action={<Button title="Browse kitchens" onPress={() => router.navigate('/')} />}
        />
      ) : (
        <>
          {active.length ? <SectionTitle>Active</SectionTitle> : null}
          {active.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
          {past.length ? <SectionTitle>Past orders</SectionTitle> : null}
          {past.map((o) => (
            <OrderCard key={o.id} order={o} />
          ))}
        </>
      )}
    </Screen>
  );
}

function OrderCard({ order: o }: { order: OrderSummary }) {
  const open = isOpen(o.status);
  return (
    <Card tone={open ? 'primary' : undefined} onPress={() => router.push(`/order/${o.id}`)}>
      <Row gap={12}>
        <View style={{ width: 44, height: 44, borderRadius: 12, overflow: 'hidden' }}>
          <KitchenArt name={o.businessName} initialSize={20} style={{ width: '100%', height: '100%' }} />
        </View>
        <View style={{ flex: 1 }}>
          <Text weight="bold" numberOfLines={1}>
            {o.businessName}
          </Text>
          <Text variant="tiny" muted>
            #{o.orderNo} · {istDateTime(o.placedAt)}
          </Text>
        </View>
        <Pill tone={open ? 'primary' : o.status === 'Delivered' ? 'green' : 'neutral'}>{statusLabel(o.status)}</Pill>
      </Row>
      <Text variant="small" muted style={{ marginVertical: 12 }}>
        {o.itemsText}
      </Text>
      <Row gap={12} style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Text weight="extrabold" style={{ flex: 1 }}>
          {rupees(o.total)}
        </Text>
        {needsPayment(o) ? (
          <Row gap={4}>
            <Icon name="qrcode" size={16} color={colors.primary} />
            <Text variant="small" weight="extrabold" color={colors.primary}>
              Pay by UPI
            </Text>
          </Row>
        ) : (
          <Text variant="small" muted>
            {o.paymentMethod === 'Upi' ? 'UPI' : 'Cash'}
          </Text>
        )}
        <Icon name="chevron-right" size={18} color={colors.faint} />
      </Row>
    </Card>
  );
}
