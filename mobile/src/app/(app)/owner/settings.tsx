import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useMyKitchen } from '@/api/hooks';
import { useKitchenSettings } from '@/api/owner';
import { Button, Card, CardTitle, Field, Row, Screen, Switch, Text, colors } from '@/ui';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const tidy = (v: string) => v.replace(/[^\d:]/g, '').slice(0, 5);

/** B-02: daily hours in Indian time (may pass midnight), last order time, minimum order and delivery charge. */
export default function HoursAndCharges() {
  const k = useMyKitchen().data;
  const save = useKitchenSettings();
  const s = k?.settings;
  const [allDay, setAllDay] = useState(!!s && s.opensAt === s.closesAt);
  const [opensAt, setOpensAt] = useState(s?.opensAt ?? '08:00');
  const [closesAt, setClosesAt] = useState(s?.closesAt ?? '21:00');
  const [until, setUntil] = useState(s?.acceptOrdersUntil ?? '');
  const [minimum, setMinimum] = useState(String(s?.minOrderValue ?? 0));
  const [delivery, setDelivery] = useState(String(s?.deliveryCharge ?? 0));
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const open = allDay ? '00:00' : opensAt;
    const close = allDay ? '00:00' : closesAt;
    if (!TIME.test(open) || !TIME.test(close) || (until && !TIME.test(until))) {
      setError('Write times as 24-hour HH:MM, like 08:00 or 21:30.');
      return;
    }
    const min = Number(minimum || 0);
    const charge = Number(delivery || 0);
    if (Number.isNaN(min) || Number.isNaN(charge) || min < 0 || charge < 0) {
      setError('Amounts must be numbers, 0 or more.');
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({
        opensAt: open,
        closesAt: close,
        acceptOrdersUntil: until || null,
        minOrderValue: min,
        deliveryCharge: charge,
      });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen
      title="Hours and charges"
      back
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Text color={colors.danger}>{error}</Text> : null}
          <Button title="Save" size="large" busy={save.isPending} onPress={submit} />
        </View>
      }
    >
      <Card style={{ gap: 14 }}>
        <CardTitle icon="clock">Opening hours (Indian time)</CardTitle>
        <Row gap={12}>
          <Text weight="semibold" style={{ flex: 1 }}>
            Open all day
          </Text>
          <Switch value={allDay} onChange={setAllDay} label="Open all day" />
        </Row>
        {!allDay ? (
          <Row gap={12}>
            <Field label="Opens" value={opensAt} onChangeText={(v) => setOpensAt(tidy(v))} keyboardType="numbers-and-punctuation" placeholder="08:00" containerStyle={{ flex: 1 }} />
            <Field label="Closes" value={closesAt} onChangeText={(v) => setClosesAt(tidy(v))} keyboardType="numbers-and-punctuation" placeholder="22:00" containerStyle={{ flex: 1 }} />
          </Row>
        ) : null}
        <Field
          label="Last order time (optional)"
          value={until}
          onChangeText={(v) => setUntil(tidy(v))}
          keyboardType="numbers-and-punctuation"
          placeholder="21:30"
          hint="Orders stop at this time even if you are still open. Must be within your hours."
        />
      </Card>
      <Card style={{ gap: 14 }}>
        <CardTitle icon="credit-card">Charges</CardTitle>
        <Field label="Minimum order (₹)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" />
        <Field
          label="Delivery charge (₹)"
          value={delivery}
          onChangeText={setDelivery}
          keyboardType="decimal-pad"
          hint="For your own society. Other societies can have their own, under Delivery societies."
        />
      </Card>
    </Screen>
  );
}
