import { usePrep } from '@/api/owner';
import { errorMessage } from '@/api/client';
import { Callout, Card, Empty, Row, Screen, Skeleton, Text, VegMark, colors } from '@/ui';

/** B-07: how many of each dish to make for today's open orders. */
export default function Prep() {
  const prep = usePrep();
  return (
    <Screen title="Prep list" subtitle="What to cook for today's orders" back refreshing={prep.isRefetching} onRefresh={() => void prep.refetch()}>
      {prep.isPending ? (
        <Skeleton height={200} />
      ) : prep.isError ? (
        <Callout tone="danger" icon="alert-triangle">
          {errorMessage(prep.error)}
        </Callout>
      ) : prep.data.items.length === 0 ? (
        <Empty icon="package" title="Nothing to cook yet" text="Dishes from accepted orders appear here." />
      ) : (
        <>
          <Text muted>
            {prep.data.ordersToPrepare} orders to cook · {prep.data.ordersAwaitingAcceptance} waiting for you to accept
          </Text>
          <Card style={{ gap: 0, paddingVertical: 4 }}>
            {prep.data.items.map((line, i) => (
              <Row key={i} gap={10} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <VegMark isVeg={line.isVeg} />
                <Text weight="semibold" style={{ flex: 1 }}>
                  {line.name}
                </Text>
                <Text variant="heading">{line.toPrepare}</Text>
                {line.awaitingAcceptance ? (
                  <Text variant="small" muted>
                    +{line.awaitingAcceptance} new
                  </Text>
                ) : null}
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
