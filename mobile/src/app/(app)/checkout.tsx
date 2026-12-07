import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useKitchen, usePlaceOrder } from '@/api/customer';
import { errorMessage } from '@/api/client';
import type { PaymentMethod } from '@/api/types';
import { useSession } from '@/auth/session';
import { MAX_QUANTITY, cartSubtotal, useCart } from '@/cart/cart';
import { rupees, time12 } from '@/lib/format';
import {
  Button,
  Callout,
  Card,
  CardTitle,
  Divider,
  Empty,
  Field,
  OptionCard,
  Row,
  Screen,
  Segmented,
  Stepper,
  Text,
  VegMark,
  colors,
} from '@/ui';

type When = 'now' | 'today' | 'tomorrow';

/** C-06: items, cooking note, delivery time, payment method and the bill, then "Place order". */
export default function Checkout() {
  const cart = useCart((s) => s.cart);
  const setQuantity = useCart((s) => s.setQuantity);
  const clear = useCart((s) => s.clear);
  const profile = useSession((s) => s.user?.profile);
  const kitchen = useKitchen(cart?.businessId ?? '');
  const place = usePlaceOrder();

  const [note, setNote] = useState('');
  const [when, setWhen] = useState<When>('now');
  const [time, setTime] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('Cod');
  const [error, setError] = useState<string | null>(null);

  if (!cart) {
    return (
      <Screen title="Checkout" back>
        <Empty
          icon="shopping-bag"
          title="Your cart is empty"
          text="Pick something tasty from a kitchen near you."
          action={<Button title="Browse kitchens" onPress={() => router.replace('/')} />}
        />
      </Screen>
    );
  }

  const k = kitchen.data;
  const subtotal = cartSubtotal(cart);
  const delivery = k?.deliveryCharge ?? 0;
  const total = subtotal + delivery;
  const shortBy = Math.max(0, (k?.minOrderValue ?? 0) - subtotal);
  const timeOk = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

  async function submit() {
    if (!cart) {
      return;
    }
    if (when !== 'now' && !timeOk) {
      setError('Enter a delivery time like 19:30.');
      return;
    }
    setError(null);
    try {
      const order = await place.mutateAsync({
        businessId: cart.businessId,
        items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
        note: note.trim() || null,
        preferredDay: when === 'now' ? null : when,
        preferredTime: when === 'now' ? null : time,
        paymentMethod: payment,
        idempotencyKey: cart.checkoutKey,
      });
      clear();
      router.replace(`/order/${order.id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen
      title="Checkout"
      subtitle={cart.businessName}
      back
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text color={colors.danger}>{error}</Text> : null}
          <Button
            title="Place order"
            trailing={rupees(total)}
            size="large"
            busy={place.isPending}
            disabled={shortBy > 0 || !k}
            onPress={submit}
          />
        </View>
      }
    >
      {k && !k.deliversToYou ? (
        <Callout tone="danger" icon="alert-triangle" title={`${k.name} does not deliver to your society`}>
          You can ask them to deliver from their page.
        </Callout>
      ) : null}

      <Card>
        <CardTitle icon="shopping-bag">Your items</CardTitle>
        {cart.lines.map((line) => (
          <Row key={line.itemId} gap={10} style={{ paddingVertical: 8 }}>
            <VegMark isVeg={line.isVeg} />
            <View style={{ flex: 1 }}>
              <Text weight="semibold">{line.name}</Text>
              <Text variant="small" muted>
                {rupees(line.price)}
              </Text>
            </View>
            <Stepper value={line.quantity} max={MAX_QUANTITY} onChange={(q) => setQuantity(line.itemId, q)} label={line.name} />
            <Text weight="bold" style={{ minWidth: 60, textAlign: 'right' }}>
              {rupees(line.price * line.quantity)}
            </Text>
          </Row>
        ))}
        <Text
          weight="bold"
          color={colors.primary}
          style={{ marginTop: 6 }}
          onPress={() => router.navigate(`/kitchens/${cart.businessId}`)}
        >
          + Add more items
        </Text>
        {shortBy > 0 && k ? (
          <View style={{ marginTop: 12 }}>
            <Callout tone="amber" icon="info">
              {`Add ${rupees(shortBy)} more. ${k.name} takes orders from ${rupees(k.minOrderValue)}.`}
            </Callout>
          </View>
        ) : null}
      </Card>

      <Card>
        <CardTitle icon="edit-3">Cooking instructions</CardTitle>
        <Field
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={300}
          placeholder="Less spicy, no onion, ring the bell twice…"
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <CardTitle icon="map-pin">Delivery</CardTitle>
        <View style={{ marginTop: -8 }}>
          <Text weight="bold">
            Tower {profile?.tower}, Flat {profile?.flat}
          </Text>
          <Text variant="small" muted>
            {profile?.societyName}
          </Text>
        </View>
        <Segmented<When>
          value={when}
          onChange={setWhen}
          options={[
            { value: 'now', label: 'ASAP' },
            { value: 'today', label: 'Later today' },
            { value: 'tomorrow', label: 'Tomorrow' },
          ]}
        />
        {when !== 'now' ? (
          <Field
            label={`Time (kitchen hours ${time12(k?.opensAt)} – ${time12(k?.closesAt)})`}
            value={time}
            onChangeText={(v) => setTime(v.replace(/[^\d:]/g, '').slice(0, 5))}
            placeholder="19:30"
            keyboardType="numbers-and-punctuation"
            hint="24-hour time, at least 15 minutes from now"
          />
        ) : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <CardTitle icon="credit-card">Payment</CardTitle>
        {k?.acceptsUpi ? (
          <OptionCard
            icon="qrcode"
            title="UPI"
            subtitle="Pay the kitchen directly with any UPI app once they accept"
            selected={payment === 'Upi'}
            onPress={() => setPayment('Upi')}
          />
        ) : null}
        <OptionCard
          icon="cash"
          title="Cash on delivery"
          subtitle="Pay when your food arrives"
          selected={payment === 'Cod'}
          onPress={() => setPayment('Cod')}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <CardTitle icon="file-text">Bill details</CardTitle>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Item total</Text>
          <Text>{rupees(subtotal)}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Delivery fee</Text>
          <Text>{delivery > 0 ? rupees(delivery) : 'Free'}</Text>
        </Row>
        <Divider dashed />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text weight="extrabold">To pay</Text>
          <Text weight="extrabold">{rupees(total)}</Text>
        </Row>
      </Card>
    </Screen>
  );
}
