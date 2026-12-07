import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useAdminTypes, useTypeActions } from '@/api/admin';
import { errorMessage } from '@/api/client';
import type { BusinessType } from '@/api/types';
import { Button, Callout, Card, Field, Pill, Row, Screen, Skeleton, Switch, Text, colors } from '@/ui';

/** Kitchen types and their categories are data: switch them on or off, add categories (rule 7). */
export default function KitchenTypes() {
  const types = useAdminTypes();
  return (
    <Screen title="Kitchen types" back refreshing={types.isRefetching} onRefresh={() => void types.refetch()}>
      <Callout icon="info">
        Types with ordering get a menu and orders; the others get a profile and WhatsApp enquiries. Switch off what KBK
        does not offer yet.
      </Callout>
      {types.isPending ? <Skeleton height={300} /> : types.data?.map((t) => <TypeCard key={t.id} type={t} />)}
    </Screen>
  );
}

function TypeCard({ type: t }: { type: BusinessType }) {
  const actions = useTypeActions();
  const [name, setName] = useState('');
  const fail = (e: unknown) => Alert.alert('Could not save', errorMessage(e));
  return (
    <Card style={{ gap: 10 }}>
      <Row gap={10}>
        <View style={{ flex: 1 }}>
          <Row gap={6}>
            <Text variant="subheading">{t.name}</Text>
            {t.orderingEnabled ? <Pill tone="green">Ordering</Pill> : <Pill>Listing</Pill>}
          </Row>
        </View>
        <Switch value={t.isActive} label={`${t.name} on`} onChange={(isActive) => actions.saveType.mutate({ ...t, isActive }, { onError: fail })} />
      </Row>
      {t.categories.map((c) => (
        <Row key={c.id} gap={10} style={{ paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
          <Text style={{ flex: 1 }} color={c.isActive ? colors.text : colors.faint}>
            {c.name}
          </Text>
          <Switch
            value={c.isActive}
            label={`${c.name} on`}
            onChange={(isActive) => actions.saveCategory.mutate({ id: c.id, name: c.name, sortOrder: c.sortOrder, isActive }, { onError: fail })}
          />
        </Row>
      ))}
      <Row gap={8}>
        <Field value={name} onChangeText={setName} placeholder="New category" containerStyle={{ flex: 1 }} />
        <Button
          title="Add"
          size="small"
          disabled={!name.trim()}
          onPress={() =>
            actions.addCategory.mutate(
              { typeId: t.id, name: name.trim(), sortOrder: t.categories.length + 1 },
              { onSuccess: () => setName(''), onError: fail },
            )
          }
        />
      </Row>
    </Card>
  );
}
