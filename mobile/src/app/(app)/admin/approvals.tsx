import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { useAdminBusinesses, useDecideBusiness } from '@/api/admin';
import { errorMessage } from '@/api/client';
import type { AdminBusiness, BusinessStatus } from '@/api/types';
import { formatPhone, istDateTime } from '@/lib/format';
import { Button, Callout, Card, Chip, Empty, Field, Pill, RoundButton, Row, Screen, Skeleton, Text, colors } from '@/ui';

const TABS: BusinessStatus[] = ['Pending', 'Active', 'Rejected', 'Deactivated'];

/** A-02: approve, reject (with a note the owner sees) or switch off kitchens. */
export default function Approvals() {
  const [status, setStatus] = useState<BusinessStatus>('Pending');
  const list = useAdminBusinesses(status);
  return (
    <Screen title="Approvals" back refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {TABS.map((t) => (
          <Chip key={t} label={t} on={status === t} onPress={() => setStatus(t)} />
        ))}
      </ScrollView>
      {list.isPending ? (
        <Skeleton height={200} />
      ) : list.isError ? (
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(list.error)}
        </Callout>
      ) : list.data.length === 0 ? (
        <Empty icon="check-circle" title="Nothing here" text={status === 'Pending' ? 'No kitchens are waiting for approval.' : undefined} />
      ) : (
        list.data.map((b) => <KitchenReview key={b.id} kitchen={b} />)
      )}
    </Screen>
  );
}

function KitchenReview({ kitchen: b }: { kitchen: AdminBusiness }) {
  const decide = useDecideBusiness();
  const [note, setNote] = useState('');
  const run = (decision: 'approve' | 'reject' | 'deactivate') => {
    if (decision !== 'approve' && !note.trim()) {
      Alert.alert('Add a note', 'Tell the owner why, in the note.');
      return;
    }
    decide.mutate(
      { id: b.id, decision, note: note.trim() || null },
      { onError: (e) => Alert.alert('Could not update', errorMessage(e)) },
    );
  };
  return (
    <Card style={{ gap: 10 }}>
      {b.photoUrls.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {b.photoUrls.map((url) => (
            <Image key={url} source={url} style={{ width: 140, height: 100, borderRadius: 12 }} />
          ))}
        </ScrollView>
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="heading" style={{ flex: 1 }}>
          {b.name}
        </Text>
        <Pill tone={b.status === 'Active' ? 'green' : b.status === 'Pending' ? 'amber' : 'danger'}>{b.status}</Pill>
      </Row>
      <Text variant="small" muted>
        {b.businessTypeName} · {b.categoryName} · {b.societyName} · since {istDateTime(b.createdAt)}
      </Text>
      {b.description ? <Text variant="small">{b.description}</Text> : null}
      <Row gap={10}>
        <View style={{ flex: 1 }}>
          <Text weight="bold">{b.ownerName}</Text>
          <Text variant="small" muted>
            {formatPhone(b.ownerPhone)} · Flat {b.ownerAddress}
          </Text>
          <Text variant="small" muted>
            UPI {b.upiId ?? 'none'} · FSSAI {b.fssaiNumber ?? 'none'}
          </Text>
        </View>
        <RoundButton icon="phone" label="Call owner" onPress={() => void Linking.openURL(`tel:${b.ownerPhone}`)} />
      </Row>
      {b.statusNote ? (
        <Text variant="small" color={colors.danger}>
          Note: {b.statusNote}
        </Text>
      ) : null}
      <Field value={note} onChangeText={setNote} maxLength={500} multiline placeholder="Note for the owner (needed to reject or switch off)" />
      <Row gap={8}>
        {b.status !== 'Active' ? <Button title="Approve" kind="green" size="small" style={{ flex: 1 }} busy={decide.isPending} onPress={() => run('approve')} /> : null}
        {b.status === 'Pending' ? <Button title="Reject" kind="danger" size="small" style={{ flex: 1 }} onPress={() => run('reject')} /> : null}
        {b.status === 'Active' || b.status === 'Pending' ? (
          <Button title="Switch off" kind="danger" size="small" style={{ flex: 1 }} onPress={() => run('deactivate')} />
        ) : null}
      </Row>
    </Card>
  );
}
