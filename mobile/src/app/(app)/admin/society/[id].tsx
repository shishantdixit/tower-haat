import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useAdminSocieties, useAdminTowers, useSocietyActions, useTowerActions } from '@/api/admin';
import { errorMessage } from '@/api/client';
import type { ImportFlatsResult } from '@/api/types';
import { Button, Callout, Card, CardTitle, Field, Row, Screen, Skeleton, Switch, Text, colors } from '@/ui';

/** A-01: a society's towers and flats, bulk upload as "Tower,Flat" lines, and switching it on or off. */
export default function SocietyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const society = useAdminSocieties().data?.find((s) => s.id === id);
  const towers = useAdminTowers(id);
  const actions = useSocietyActions();
  const towerActions = useTowerActions(id);
  const [csv, setCsv] = useState('');
  const [result, setResult] = useState<ImportFlatsResult | null>(null);

  return (
    <Screen title={society?.name ?? 'Society'} subtitle={society?.city} back refreshing={towers.isRefetching} onRefresh={() => void towers.refetch()}>
      {society ? (
        <Card>
          <Row gap={12}>
            <View style={{ flex: 1 }}>
              <Text weight="bold">{society.isActive ? 'Open for sign-up' : 'Switched off'}</Text>
              <Text variant="small" muted>
                {society.residents} residents · {society.flats} flats
              </Text>
            </View>
            <Switch
              value={society.isActive}
              label="Society active"
              onChange={(active) =>
                actions.setActive.mutate({ id, active }, { onError: (e) => Alert.alert('Could not change', errorMessage(e)) })
              }
            />
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: 12 }}>
        <CardTitle icon="upload">Bulk upload flats</CardTitle>
        <Text variant="small" muted>
          One flat per line as Tower,Flat. Towers are created as needed; flats already listed are skipped.
        </Text>
        <Field value={csv} onChangeText={setCsv} multiline autoCapitalize="characters" placeholder={'A,101\nA,102\nB,101'} style={{ minHeight: 120 }} />
        <Button
          title="Upload"
          icon="upload"
          disabled={!csv.trim()}
          busy={towerActions.importFlats.isPending}
          onPress={() =>
            towerActions.importFlats.mutate(csv, {
              onSuccess: (r) => {
                setResult(r);
                if (!r.errors.length) {
                  setCsv('');
                }
              },
              onError: (e) => Alert.alert('Could not upload', errorMessage(e)),
            })
          }
        />
        {result ? (
          <Callout tone={result.errors.length ? 'amber' : 'green'} icon="check-circle" title={`${result.flatsCreated} flats and ${result.towersCreated} towers added`}>
            {[`${result.flatsAlreadyListed} were already listed.`, ...result.errors.map((e) => `Line ${e.line}: ${e.message}`)].join('\n')}
          </Callout>
        ) : null}
      </Card>

      <Card style={{ gap: 4 }}>
        <CardTitle icon="home">Towers</CardTitle>
        {towers.isPending ? (
          <Skeleton height={80} />
        ) : towers.data?.length ? (
          towers.data.map((t, i) => (
            <Row key={t.id} gap={10} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <Text weight="bold">Tower {t.name}</Text>
                <Text variant="small" muted numberOfLines={2}>
                  {t.flats.length} flats: {t.flats.map((f) => f.number).join(', ')}
                </Text>
              </View>
              <Button
                title="Delete"
                kind="danger"
                size="small"
                onPress={() =>
                  Alert.alert(`Delete tower ${t.name}?`, 'Only works while nobody lives in its flats.', [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => towerActions.deleteTower.mutate(t.id, { onError: (e) => Alert.alert('Could not delete', errorMessage(e)) }),
                    },
                  ])
                }
              />
            </Row>
          ))
        ) : (
          <Text variant="small" muted>
            No towers yet. Residents type their tower and flat until you upload the list.
          </Text>
        )}
      </Card>
    </Screen>
  );
}
