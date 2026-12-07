import { useState } from 'react';
import { Alert, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useMyKitchen } from '@/api/hooks';
import { useDeliveryArea, useDeliveryRequests, useSocieties } from '@/api/owner';
import type { DeliveryArea } from '@/api/types';
import { rupees } from '@/lib/format';
import { Button, Callout, Card, CardTitle, Field, Icon, Picker, Pill, Row, Screen, Skeleton, Text, colors } from '@/ui';

const amount = (v: string): number | null => (v.trim() === '' ? null : Number(v));

/** The societies the kitchen delivers to, residents' requests for more, and adding one. */
export default function DeliverySocieties() {
  const k = useMyKitchen().data;
  const societies = useSocieties();
  const requests = useDeliveryRequests();
  const change = useDeliveryArea();
  const [adding, setAdding] = useState<string | null>(null);
  const [charge, setCharge] = useState('');
  const [minimum, setMinimum] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  if (!k) {
    return (
      <Screen title="Delivery societies" back>
        <Skeleton height={200} />
      </Screen>
    );
  }

  const served = new Set(k.deliveryAreas.map((a) => a.societyId));
  const available = (societies.data ?? []).filter((s) => !served.has(s.id));
  const run = (c: Parameters<typeof change.mutate>[0], done?: () => void) =>
    change.mutate(c, { onSuccess: done, onError: (e) => Alert.alert('Could not save', errorMessage(e)) });

  return (
    <Screen
      title="Delivery societies"
      subtitle={`${k.deliveryAreas.length} ${k.deliveryAreas.length === 1 ? 'society' : 'societies'}`}
      back
      refreshing={requests.isRefetching}
      onRefresh={() => void requests.refetch()}
    >
      <Callout icon="info">
        Residents of these societies can order from you. Each society can have its own delivery charge and minimum order;
        empty means your usual ones ({rupees(k.settings.deliveryCharge)} delivery, minimum {rupees(k.settings.minOrderValue)}).
      </Callout>

      {requests.data?.length ? (
        <Card tone="primary" style={{ gap: 12 }}>
          <CardTitle icon="send">Residents want you</CardTitle>
          {requests.data.map((r) => (
            <Row key={r.societyId} gap={10}>
              <View style={{ flex: 1 }}>
                <Text weight="bold">{r.societyName}</Text>
                <Text variant="small" muted>
                  {r.count} {r.count === 1 ? 'resident asked' : 'residents asked'} you to deliver there
                </Text>
              </View>
              <Button
                title="Deliver"
                size="small"
                busy={change.isPending}
                onPress={() => run({ kind: 'set', societyId: r.societyId, deliveryCharge: null, minOrderValue: null })}
              />
            </Row>
          ))}
          <Text variant="tiny" muted>
            They get a notification when you start delivering. Who asked stays private.
          </Text>
        </Card>
      ) : null}

      <Card style={{ gap: 4 }}>
        <CardTitle icon="map">You deliver to</CardTitle>
        {k.deliveryAreas.map((a, i) => (
          <AreaRow
            key={a.societyId}
            area={a}
            first={i === 0}
            editing={editing === a.societyId}
            busy={change.isPending}
            onEdit={() => setEditing(editing === a.societyId ? null : a.societyId)}
            onSave={(deliveryCharge, minOrderValue) =>
              run({ kind: 'set', societyId: a.societyId, deliveryCharge, minOrderValue }, () => setEditing(null))
            }
            onRemove={
              k.deliveryAreas.length > 1
                ? () =>
                    Alert.alert(`Stop delivering to ${a.societyName}?`, 'Residents there can no longer order from you.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Stop', style: 'destructive', onPress: () => run({ kind: 'remove', societyId: a.societyId }) },
                    ])
                : undefined
            }
          />
        ))}
      </Card>

      <Card style={{ gap: 12 }}>
        <CardTitle icon="plus-circle">Add a society</CardTitle>
        {available.length === 0 ? (
          <Text variant="small" muted>
            You deliver to every society on KBK. More are added as KBK grows.
          </Text>
        ) : (
          <>
            <Picker
              label="Society"
              value={adding}
              options={available.map((s) => ({ value: s.id, label: s.name, detail: s.city }))}
              onChange={setAdding}
            />
            <Row gap={12}>
              <Field label="Delivery (₹)" value={charge} onChangeText={setCharge} keyboardType="decimal-pad" placeholder="Usual" containerStyle={{ flex: 1 }} />
              <Field label="Min order (₹)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" placeholder="Usual" containerStyle={{ flex: 1 }} />
            </Row>
            <Button
              title="Start delivering there"
              icon="plus"
              disabled={!adding}
              busy={change.isPending}
              onPress={() =>
                adding &&
                run({ kind: 'set', societyId: adding, deliveryCharge: amount(charge), minOrderValue: amount(minimum) }, () => {
                  setAdding(null);
                  setCharge('');
                  setMinimum('');
                })
              }
            />
          </>
        )}
      </Card>
    </Screen>
  );
}

function AreaRow({
  area: a,
  first,
  editing,
  busy,
  onEdit,
  onSave,
  onRemove,
}: {
  area: DeliveryArea;
  first: boolean;
  editing: boolean;
  busy: boolean;
  onEdit: () => void;
  onSave: (deliveryCharge: number | null, minOrderValue: number | null) => void;
  onRemove?: () => void;
}) {
  const [charge, setCharge] = useState(a.deliveryCharge?.toString() ?? '');
  const [minimum, setMinimum] = useState(a.minOrderValue?.toString() ?? '');
  const charges =
    a.deliveryCharge === null && a.minOrderValue === null
      ? 'Your usual charges'
      : [
          a.deliveryCharge !== null ? (a.deliveryCharge > 0 ? `${rupees(a.deliveryCharge)} delivery` : 'Free delivery') : null,
          a.minOrderValue !== null ? `Min ${rupees(a.minOrderValue)}` : null,
        ]
          .filter(Boolean)
          .join(' · ');
  return (
    <View style={{ paddingVertical: 10, gap: 10, borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}>
      <Row gap={10}>
        <Icon name="map-pin" size={18} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Row gap={6}>
            <Text weight="bold">{a.societyName}</Text>
            {a.isHome ? <Pill>Your society</Pill> : null}
          </Row>
          <Text variant="small" muted>
            {charges}
          </Text>
        </View>
        <Button title={editing ? 'Close' : 'Edit'} kind="plain" size="small" onPress={onEdit} />
      </Row>
      {editing ? (
        <View style={{ gap: 10 }}>
          <Row gap={12}>
            <Field label="Delivery (₹)" value={charge} onChangeText={setCharge} keyboardType="decimal-pad" placeholder="Usual" containerStyle={{ flex: 1 }} />
            <Field label="Min order (₹)" value={minimum} onChangeText={setMinimum} keyboardType="decimal-pad" placeholder="Usual" containerStyle={{ flex: 1 }} />
          </Row>
          <Row gap={10}>
            <Button title="Save" size="small" busy={busy} style={{ flex: 1 }} onPress={() => onSave(amount(charge), amount(minimum))} />
            {onRemove ? <Button title="Stop delivering" kind="danger" size="small" style={{ flex: 1 }} onPress={onRemove} /> : null}
          </Row>
        </View>
      ) : null}
    </View>
  );
}
