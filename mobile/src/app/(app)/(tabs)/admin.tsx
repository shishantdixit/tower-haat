import { View } from 'react-native';
import { useAdminBusinesses, useAdminSocieties } from '@/api/admin';
import { Tile, Tiles } from '@/components/tile';
import { Screen, Text } from '@/ui';

/** The platform admin's tools: approvals, societies, kitchen types, numbers, backups and errors. */
export default function AdminHome() {
  const pending = useAdminBusinesses('Pending');
  const societies = useAdminSocieties();
  const waiting = pending.data?.length ?? 0;
  return (
    <Screen
      refreshing={pending.isRefetching}
      onRefresh={() => {
        void pending.refetch();
        void societies.refetch();
      }}
    >
      <View>
        <Text variant="tiny" muted>
          KBK ADMIN
        </Text>
        <Text variant="title">Admin</Text>
      </View>
      <Tiles>
        <Tile icon="check-square" title="Approvals" text="New and edited kitchens" badge={waiting ? `${waiting} waiting` : undefined} href="/admin/approvals" />
        <Tile icon="home" title="Societies" text={`${societies.data?.length ?? 0} on KBK`} href="/admin/societies" />
        <Tile icon="layers" title="Kitchen types" text="Types and categories" href="/admin/types" />
        <Tile icon="bar-chart-2" title="Pilot stats" text="Orders and kitchens" href="/admin/stats" />
        <Tile icon="download" title="Backups" text="Nightly database copies" href="/admin/backups" />
        <Tile icon="alert-triangle" title="Error log" text="Problems on the server" href="/admin/errors" />
      </Tiles>
    </Screen>
  );
}


