import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useAdminSocieties, useSocietyActions } from '@/api/admin';
import { errorMessage } from '@/api/client';
import { Button, Card, CardTitle, Field, Pill, Row, Screen, Skeleton, Text } from '@/ui';

/** A-01: the societies on KBK; residents can only join active ones. */
export default function Societies() {
  const list = useAdminSocieties();
  const actions = useSocietyActions();
  const [name, setName] = useState('');
  const [city, setCity] = useState('');

  return (
    <Screen title="Societies" back refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      {list.isPending ? (
        <Skeleton height={160} />
      ) : (
        list.data?.map((s) => (
          <Card key={s.id} onPress={() => router.push(`/admin/society/${s.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="subheading">{s.name}</Text>
              <Pill tone={s.isActive ? 'green' : 'neutral'}>{s.isActive ? 'Active' : 'Off'}</Pill>
            </Row>
            <Text variant="small" muted>
              {s.city} · {s.towers} towers · {s.flats} flats · {s.residents} residents
            </Text>
          </Card>
        ))
      )}
      <Card style={{ gap: 12 }}>
        <CardTitle icon="plus-circle">Add a society</CardTitle>
        <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Gaur City 2" />
        <Field label="City" value={city} onChangeText={setCity} placeholder="e.g. Greater Noida West" />
        <Button
          title="Add society"
          busy={actions.create.isPending}
          disabled={!name.trim() || !city.trim()}
          onPress={() =>
            actions.create.mutate(
              { name: name.trim(), city: city.trim() },
              {
                onSuccess: (s) => {
                  setName('');
                  setCity('');
                  router.push(`/admin/society/${s.id}`);
                },
                onError: (e) => Alert.alert('Could not add', errorMessage(e)),
              },
            )
          }
        />
      </Card>
    </Screen>
  );
}
