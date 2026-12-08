import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useMyKitchen } from '@/api/hooks';
import { useEnterOrder, useItems, useSocieties } from '@/api/owner';
import type { OrderSource, PaymentMethod } from '@/api/types';
import { rupees } from '@/lib/format';
import { Button, Callout, Card, CardTitle, Divider, Field, Picker, Row, Screen, Segmented, Skeleton, Stepper, Text, VegMark, colors } from '@/ui';

type Source = Exclude<OrderSource, 'App'>;

/** An order taken on WhatsApp, a call or in person, entered so all orders are in one place. */
export default function NewOrder() {
  const k = useMyKitchen().data;
  const items = useItems();
  const societies = useSocieties();
  const enter = useEnterOrder();

  const [source, setSource] = useState<Source>('WhatsApp');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [societyId, setSocietyId] = useState<string | null>(null);
  const [tower, setTower] = useState('');
  const [flat, setFlat] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [charge, setCharge] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentMethod>('Cod');
  const [note, setNote] = useState('');
  const [key] = useState(() => randomUUID());
  const [error, setError] = useState<string | null>(null);

  const society = societyId ?? k?.homeSocietyId ?? null;
  // Societies the kitchen delivers to come first, then the rest.
  const options = useMemo(() => {
    const served = new Set(k?.deliveryAreas.map((a) => a.societyId));
    return [...(societies.data ?? [])]
      .sort((a, b) => Number(served.has(b.id)) - Number(served.has(a.id)) || a.name.localeCompare(b.name))
      .map((s) => ({ value: s.id, label: s.name, detail: served.has(s.id) ? 'You deliver here' : s.city }));
  }, [k, societies.data]);
  const area = k?.deliveryAreas.find((a) => a.societyId === society);
  const usualCharge = area?.deliveryCharge ?? k?.settings.deliveryCharge ?? 0;
  const deliveryCharge = charge === null ? usualCharge : Number(charge || 0);
  const menu = (items.data ?? []).filter((i) => !i.isHidden);
  const subtotal = menu.reduce((sum, i) => sum + i.price * (quantities[i.id] ?? 0), 0);

  if (!k) {
    return (
      <Screen title="Add an order" back>
        <Skeleton height={300} />
      </Screen>
    );
  }

  async function save() {
    const lines = Object.entries(quantities)
      .filter(([, q]) => q > 0)
      .map(([itemId, quantity]) => ({ itemId, quantity }));
    if (!name.trim() || !tower.trim() || !flat.trim() || !society) {
      setError('Enter the customer’s name, society, tower and flat.');
      return;
    }
    if (lines.length === 0) {
      setError('Add at least one dish.');
      return;
    }
    if (Number.isNaN(deliveryCharge) || deliveryCharge < 0) {
      setError('The delivery charge is a number, 0 or more.');
      return;
    }
    setError(null);
    try {
      const order = await enter.mutateAsync({
        customerName: name.trim(),
        customerPhone: phone.trim() || null,
        societyId: society,
        tower: tower.trim(),
        flat: flat.trim(),
        items: lines,
        note: note.trim() || null,
        paymentMethod: payment,
        source,
        deliveryCharge,
        idempotencyKey: key,
      });
      router.replace(`/owner/order/${order.id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen
      title="Add an order"
      subtitle="Taken on WhatsApp, a call or in person"
      back
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text color={colors.danger}>{error}</Text> : null}
          <Button title="Save order" trailing={rupees(subtotal + deliveryCharge)} size="large" busy={enter.isPending} onPress={save} />
        </View>
      }
    >
      <Callout icon="info">
        It is saved as accepted, appears in your orders and prep list, and you track its payment like any other.
      </Callout>

      <Card style={{ gap: 14 }}>
        <CardTitle icon="user">Customer</CardTitle>
        <Segmented<Source>
          value={source}
          onChange={setSource}
          options={[
            { value: 'WhatsApp', label: 'WhatsApp' },
            { value: 'Phone', label: 'Call' },
            { value: 'Other', label: 'Other' },
          ]}
        />
        <Field label="Name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Meera" />
        <Field label="Mobile (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="To send updates on WhatsApp" />
        <Picker label="Society" value={society} options={options} onChange={setSocietyId} />
        <Row gap={12}>
          <Field label="Tower" value={tower} onChangeText={setTower} maxLength={50} containerStyle={{ flex: 1 }} />
          <Field label="Flat" value={flat} onChangeText={setFlat} maxLength={20} containerStyle={{ flex: 1 }} />
        </Row>
      </Card>

      <Card style={{ gap: 4 }}>
        <CardTitle icon="list">Dishes</CardTitle>
        {items.isPending ? <Skeleton height={120} /> : null}
        {menu.map((i) => {
          const q = quantities[i.id] ?? 0;
          return (
            <Row key={i.id} gap={10} style={{ paddingVertical: 8 }}>
              <VegMark isVeg={i.isVeg} />
              <View style={{ flex: 1 }}>
                <Text weight="semibold">{i.name}</Text>
                <Text variant="small" muted>
                  {rupees(i.price)}
                  {!i.isAvailableToday ? ' · off today' : i.isSoldOut ? ' · sold out' : ''}
                </Text>
              </View>
              {q === 0 ? (
                <Button title="Add" kind="add" size="small" onPress={() => setQuantities({ ...quantities, [i.id]: 1 })} />
              ) : (
                <Stepper value={q} max={50} onChange={(v) => setQuantities({ ...quantities, [i.id]: v })} label={i.name} />
              )}
            </Row>
          );
        })}
      </Card>

      <Card style={{ gap: 14 }}>
        <CardTitle icon="credit-card">Payment and delivery</CardTitle>
        <Segmented<PaymentMethod>
          value={payment}
          onChange={setPayment}
          options={k.upiId ? [{ value: 'Cod', label: 'Cash' }, { value: 'Upi', label: 'UPI' }] : [{ value: 'Cod', label: 'Cash' }]}
        />
        <Field
          label="Delivery charge (₹)"
          value={charge ?? String(usualCharge)}
          onChangeText={setCharge}
          keyboardType="decimal-pad"
          hint={area ? 'Your charge for this society; change it if you agreed another.' : 'Your usual charge; change it if you agreed another.'}
        />
        <Field label="Note (optional)" value={note} onChangeText={setNote} multiline maxLength={300} placeholder="Less spicy, deliver at 1 pm…" />
        <Divider dashed />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text weight="extrabold">Total</Text>
          <Text weight="extrabold">{rupees(subtotal + (Number.isNaN(deliveryCharge) ? 0 : deliveryCharge))}</Text>
        </Row>
      </Card>
    </Screen>
  );
}
