import { useState } from 'react';
import { View } from 'react-native';
import { usePilotStats } from '@/api/admin';
import { rupees } from '@/lib/format';
import { Card, CardTitle, Row, Screen, Segmented, Skeleton, Text, colors } from '@/ui';

/** A-05 (early): orders per day by outcome, disputes, and each kitchen's numbers. */
export default function Stats() {
  const [days, setDays] = useState('14');
  const stats = usePilotStats(Number(days));
  const s = stats.data;
  const max = Math.max(1, ...(s?.days.map((d) => d.placed) ?? [1]));
  return (
    <Screen title="Pilot stats" back refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()}>
      <Segmented value={days} onChange={setDays} options={[{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }]} />
      {!s ? (
        <Skeleton height={300} />
      ) : (
        <>
          <Row gap={10}>
            <Metric value={s.activeBusinesses} label="Kitchens live" />
            <Metric value={s.residents} label="Residents" />
            <Metric value={s.customersInPeriod} label="Ordered" />
          </Row>
          <Card style={{ gap: 8 }}>
            <CardTitle icon="bar-chart-2">Orders a day</CardTitle>
            {s.days.map((d) => (
              <View key={d.date} style={{ gap: 4 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Text variant="small" weight="semibold">
                    {d.date}
                  </Text>
                  <Text variant="small" muted>
                    {d.placed} placed · {d.delivered} delivered{d.rejected + d.expired ? ` · ${d.rejected + d.expired} missed` : ''}
                    {d.disputed ? ` · ${d.disputed} disputed` : ''}
                  </Text>
                </Row>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden', flexDirection: 'row' }}>
                  <View style={{ width: `${(d.delivered / max) * 100}%`, backgroundColor: colors.green }} />
                  <View style={{ width: `${((d.placed - d.delivered) / max) * 100}%`, backgroundColor: colors.primary, opacity: 0.5 }} />
                </View>
              </View>
            ))}
          </Card>
          <Card style={{ gap: 8 }}>
            <CardTitle icon="chef-hat">Kitchens</CardTitle>
            {s.businesses.map((b) => (
              <Row key={b.name} gap={10}>
                <Text weight="semibold" style={{ flex: 1 }} numberOfLines={1}>
                  {b.name}
                </Text>
                <Text variant="small" muted>
                  {b.delivered}/{b.orders} · {rupees(b.deliveredValue)}
                </Text>
              </Row>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}>
      <Text variant="title">{value}</Text>
      <Text variant="tiny" muted>
        {label}
      </Text>
    </Card>
  );
}
