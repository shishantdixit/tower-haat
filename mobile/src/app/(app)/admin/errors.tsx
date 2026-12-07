import { useErrorLog } from '@/api/admin';
import { Card, Empty, Screen, Skeleton, Text, fonts } from '@/ui';

/** Warnings and errors from the server, newest last (kept 60 days). */
export default function ErrorLog() {
  const log = useErrorLog();
  return (
    <Screen title="Error log" back refreshing={log.isRefetching} onRefresh={() => void log.refetch()}>
      {log.isPending ? (
        <Skeleton height={300} />
      ) : !log.data?.length ? (
        <Empty icon="check-circle" title="No errors" text="Nothing has gone wrong recently." />
      ) : (
        <Card>
          <Text variant="tiny" selectable style={{ fontFamily: fonts.regular, lineHeight: 16 }}>
            {log.data.slice(-300).join('\n')}
          </Text>
        </Card>
      )}
    </Screen>
  );
}
