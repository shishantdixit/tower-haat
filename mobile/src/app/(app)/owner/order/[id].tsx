import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useOwnerOrder, useOwnerOrderAction } from '@/api/owner';
import type { Order, PaymentAction } from '@/api/types';
import { OrderSummary } from '@/components/order-summary';
import { useMyKitchen } from '@/api/hooks';
import { CUSTOMER_UPDATES, customerUpdateMessage, whatsAppChatUrl } from '@/lib/whatsapp';
import { rupees } from '@/lib/format';
import { isOpen, isSettled, minutesLeft, nextStepLabel, paymentLabel, statusLabel } from '@/lib/orders';
import { Button, Callout, Card, CardTitle, Chip, Field, Icon, Pill, RoundButton, Row, Screen, Skeleton, Text, colors } from '@/ui';

/** B-06: accept or reject with a reason, move through the steps, cancel with a reason. B-08: payment. */
export default function OwnerOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const order = useOwnerOrder(id);
  const act = useOwnerOrderAction(id);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState(false);
  const kitchen = useMyKitchen().data;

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
  const next = nextStepLabel(o.status);
  const run = (action: Parameters<typeof act.mutate>[0]) =>
    act.mutate(action, { onError: (e) => Alert.alert('Could not update the order', errorMessage(e)) });
  const pay = (action: PaymentAction, n?: string) => run({ kind: 'payment', action, note: n ?? null });

  return (
    <Screen
      title={`Order #${o.orderNo}`}
      subtitle={`${statusLabel(o.status, 'owner')} · ${rupees(o.total)}${o.source === 'App' ? '' : ` · via ${o.source === 'Phone' ? 'call' : o.source}`}`}
      back
      refreshing={order.isRefetching}
      onRefresh={() => void order.refetch()}
    >
      {isOpen(o.status) ? (
        <Card tone={o.status === 'Placed' ? 'green' : undefined} style={{ gap: 12 }}>
          {o.status === 'Placed' ? (
            <>
              <Row gap={8}>
                <Icon name="clock" size={18} color={colors.danger} />
                <Text variant="small" weight="bold" color={colors.danger} style={{ flex: 1 }}>
                  Accept within {minutesLeft(o.expiresAt)} min or it is cancelled automatically
                </Text>
              </Row>
              <Button title="Accept order" kind="green" size="large" icon="check" busy={act.isPending} onPress={() => run({ kind: 'accept' })} />
            </>
          ) : next ? (
            <Button title={next} size="large" iconRight="arrow-right" busy={act.isPending} onPress={() => run({ kind: 'advance' })} />
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Row gap={12}>
          <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft }}>
            <Text weight="extrabold" color={colors.primary}>
              {o.customerName.charAt(0)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text weight="bold">{o.customerName}</Text>
            <Text variant="small" muted>
              Tower {o.tower}, Flat {o.flat} · {o.societyName}
            </Text>
          </View>
          {o.customerPhone ? (
            <>
              <RoundButton icon="phone" label="Call" onPress={() => void Linking.openURL(`tel:${o.customerPhone}`)} />
              <RoundButton
                icon="whatsapp"
                label="WhatsApp"
                color={colors.whatsapp}
                onPress={() => void Linking.openURL(`https://wa.me/${o.customerPhone.replace('+', '')}`)}
              />
            </>
          ) : null}
        </Row>
      </Card>

      {o.customerPhone ? (
        <Card style={{ gap: 10 }}>
          <CardTitle icon="whatsapp">Message on WhatsApp</CardTitle>
          <Text variant="small" muted style={{ marginTop: -6 }}>
            {o.source === 'App'
              ? 'The customer gets app notifications too. Tap to send a ready message if they need one.'
              : 'Tap to send a ready message about this order.'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {CUSTOMER_UPDATES.filter((u) => u.kind !== 'payment' || !['Confirmed', 'Collected'].includes(o.payment.status)).map((u) => (
              <Chip
                key={u.kind}
                label={u.label}
                icon="whatsapp"
                onPress={() =>
                  void Linking.openURL(
                    whatsAppChatUrl(o.customerPhone, customerUpdateMessage(u.kind, o, kitchen?.name ?? o.businessName, kitchen?.upiId ?? null)),
                  )
                }
              />
            ))}
          </View>
        </Card>
      ) : null}

      <PaymentCard order={o} note={note} setNote={setNote} pay={pay} busy={act.isPending} />

      <OrderSummary order={o} view="owner" />

      {isOpen(o.status) ? (
        <Card style={{ gap: 10 }}>
          <Pressable onPress={() => setProblem(!problem)}>
            <Row>
              <Text weight="bold" color={colors.danger} style={{ flex: 1 }}>
                {o.status === 'Placed' ? 'Can’t take this order?' : 'Need to cancel?'}
              </Text>
              <Icon name={problem ? 'chevron-up' : 'chevron-down'} color={colors.danger} />
            </Row>
          </Pressable>
          {problem ? (
            <>
              <Field value={reason} onChangeText={setReason} multiline maxLength={300} placeholder="Reason for the customer, e.g. Out of paneer today" />
              <Button
                title={o.status === 'Placed' ? 'Reject order' : 'Cancel order'}
                kind="danger"
                busy={act.isPending}
                disabled={o.status !== 'Placed' && !reason.trim()}
                onPress={() => run({ kind: o.status === 'Placed' ? 'reject' : 'cancel', reason: reason.trim() })}
              />
            </>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

function PaymentCard({
  order: o,
  note,
  setNote,
  pay,
  busy,
}: {
  order: Order;
  note: string;
  setNote: (v: string) => void;
  pay: (action: PaymentAction, note?: string) => void;
  busy: boolean;
}) {
  const p = o.payment;
  const canConfirm =
    o.paymentMethod === 'Upi' &&
    ['Pending', 'CustomerMarkedPaid', 'Disputed'].includes(p.status) &&
    !['Placed', 'Rejected', 'Expired', 'CancelledByCustomer'].includes(o.status);
  const canCollect = o.paymentMethod === 'Cod' && p.status === 'Pending' && (o.status === 'OutForDelivery' || o.status === 'Delivered');
  const canRefund = isSettled(p.status) || p.status === 'CustomerMarkedPaid' || p.status === 'Disputed';
  return (
    <Card style={{ gap: 10 }}>
      <CardTitle
        icon={o.paymentMethod === 'Upi' ? 'qrcode' : 'cash'}
        right={<Pill tone={isSettled(p.status) ? 'green' : 'amber'}>{paymentLabel(o.paymentMethod, p.status, 'owner')}</Pill>}
      >
        {o.paymentMethod === 'Upi' ? 'UPI' : 'Cash on delivery'}
      </CardTitle>
      {p.utr ? (
        <Text variant="small" muted style={{ marginTop: -6 }}>
          UTR {p.utr}
        </Text>
      ) : null}
      {canConfirm ? <Button title="UPI received" kind="green" icon="check" busy={busy} onPress={() => pay('Confirm')} /> : null}
      {o.paymentMethod === 'Upi' && p.status === 'CustomerMarkedPaid' ? (
        <>
          <Field value={note} onChangeText={setNote} maxLength={300} placeholder="Note for the customer (optional)" />
          <Button title="Not received" kind="danger" busy={busy} onPress={() => pay('Dispute', note.trim() || undefined)} />
        </>
      ) : null}
      {canCollect ? <Button title="Cash collected" kind="green" icon="dollar-sign" busy={busy} onPress={() => pay('Collect')} /> : null}
      {canRefund ? (
        <Text
          weight="bold"
          color={colors.primary}
          onPress={() =>
            Alert.alert('Mark as refunded?', 'Only after you have returned the money to the customer.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Refunded', onPress: () => pay('Refund') },
            ])
          }
        >
          I refunded this payment
        </Text>
      ) : null}
    </Card>
  );
}
