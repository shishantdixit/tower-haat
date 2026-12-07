import { Alert } from 'react-native';
import { useBackupActions, useBackups } from '@/api/admin';
import { errorMessage } from '@/api/client';
import { istDateTime } from '@/lib/format';
import { Button, Callout, Card, Empty, Row, Screen, Skeleton, Text } from '@/ui';

/** Nightly database copies on the server; share one to Google Drive now and then. */
export default function Backups() {
  const backups = useBackups();
  const actions = useBackupActions();
  return (
    <Screen
      title="Backups"
      back
      right={
        <Button
          title="Back up now"
          size="small"
          busy={actions.create.isPending}
          onPress={() => actions.create.mutate(undefined, { onError: (e) => Alert.alert('Could not back up', errorMessage(e)) })}
        />
      }
      refreshing={backups.isRefetching}
      onRefresh={() => void backups.refetch()}
    >
      <Callout icon="shield">
        A copy is made every night and kept 14 days on the server. Save one to Google Drive every week. They hold
        residents’ data: keep them private.
      </Callout>
      {backups.isPending ? (
        <Skeleton height={120} />
      ) : !backups.data?.length ? (
        <Empty icon="download" title="No backups yet" />
      ) : (
        backups.data.map((b) => (
          <Card key={b.name}>
            <Row gap={10}>
              <Text style={{ flex: 1 }}>
                <Text weight="bold">{istDateTime(b.createdAt)}</Text>
                {'\n'}
                <Text variant="small" muted>
                  {(b.sizeBytes / 1024).toFixed(0)} KB
                </Text>
              </Text>
              <Button
                title="Share"
                kind="plain"
                size="small"
                icon="share"
                busy={actions.share.isPending}
                onPress={() => actions.share.mutate(b.name, { onError: (e) => Alert.alert('Could not download', errorMessage(e)) })}
              />
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
