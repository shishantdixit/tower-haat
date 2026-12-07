import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Linking, View } from 'react-native';
import { useOrder, useOrderAction } from '@/api/customer';
import { errorMessage } from '@/api/client';
import { NotificationsCard } from '@/components/notifications-card';
import { OrderSummary } from '@/components/order-summary';
import { OrderTracker } from '@/components/order-tracker';
import { UpiPay } from '@/components/upi-pay';
import { rupees } from '@/lib/format';
import { isOpen, isSettled, orderState, paymentLabel } from '@/lib/orders';
import { Button, Callout, Card, CardTitle, Icon, Pill, Screen, Skeleton, Text, colors } from '@/ui';

const tones = {
  primary: { bg: colors.primarySoft, fg: colors.primary },
  green: { bg: colors.greenSoft, fg: colors.green },
  grey: { bg: colors.surface2, fg: colors.muted },
};

/** C-07 status and tracker, C-08 payment, C-09 cancel while it waits to be accepted. */
export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useOrder(id);
  const action = useOrderAction(id);

  if (order.isPending) {
    return (
      <Screen title="Order" back>
        <Skeleton height={200} />
      </Screen>
    );
  }
  if (order.isError) {
    return (
      <Screen title="Order" back>
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(order.error)}
        </Callout>
      </Screen>
    );
  }

  const o = order.data;
  const st = orderState(o);
  const tone = tones[st.tone];
  const settled = isSettled(o.payment.status);

  const cancel = () =>
    Alert.alert('Cancel this order?', `${o.businessName} has not accepted it yet.`, [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: () => action.mutate({ kind: 'cancel' }, { onError: (e) => Alert.alert('Could not cancel', errorMessage(e)) }),
      },
    ]);

  return (
    <Screen
      title={`Order #${o.orderNo}`}
      subtitle={o.businessName}
      back
      refreshing={order.isRefetching}
      onRefresh={() => void order.refetch()}
    >
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: tone.bg,
            }}
          >
            <Icon name={st.icon} size={26} color={tone.fg} />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="heading">{st.title}</Text>
            <Text variant="small" muted>
              {st.text}
            </Text>
          </View>
        </View>
        {isOpen(o.status) || o.status === 'Delivered' ? <OrderTracker order={o} /> : null}
      </Card>

      {isOpen(o.status) ? <NotificationsCard what="updates on this order" /> : null}

      <Card tone={o.payment.upi ? 'primary' : undefined}>
        <CardTitle
          icon={o.paymentMethod === 'Upi' ? 'qrcode' : 'cash'}
          right={<Pill tone={settled ? 'green' : 'amber'}>{paymentLabel(o.paymentMethod, o.payment.status, 'customer')}</Pill>}
        >
          {o.paymentMethod === 'Upi' ? 'UPI' : 'Cash on delivery'}
        </CardTitle>
        {o.payment.note ? (
          <View style={{ marginBottom: 12 }}>
            <Callout tone="danger" icon="alert-triangle">{`“${o.payment.note}”`}</Callout>
          </View>
        ) : null}
        {o.payment.upi ? (
          <UpiPay orderId={o.id} upi={o.payment.upi} />
        ) : o.paymentMethod === 'Upi' && o.status === 'Placed' ? (
          <Text variant="small" muted>
            You’ll pay {rupees(o.total)} to {o.businessName} by UPI once they accept.
          </Text>
        ) : o.paymentMethod === 'Cod' && o.payment.status === 'Pending' ? (
          <Text variant="small" muted>
            Keep {rupees(o.total)} ready when your food arrives.
          </Text>
        ) : o.payment.utr ? (
          <Text variant="small" muted>
            UTR {o.payment.utr}
          </Text>
        ) : null}
      </Card>

      <OrderSummary order={o} />

      <Button
        title={`Message ${o.businessName}`}
        kind="plain"
        icon="whatsapp"
        onPress={() => void Linking.openURL(o.businessWhatsAppUrl)}
      />
      {o.status === 'Placed' ? <Button title="Cancel order" kind="danger" busy={action.isPending} onPress={cancel} /> : null}
      {!isOpen(o.status) ? (
        <Button title={`Order again from ${o.businessName}`} kind="outline" onPress={() => router.push(`/kitchens/${o.businessId}`)} />
      ) : null}
    </Screen>
  );
}
