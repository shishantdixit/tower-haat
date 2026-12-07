import { Empty, Screen } from '@/ui';

export default function Orders() {
  return (
    <Screen title="Your orders" back={false}>
      <Empty icon="file-text" title="No orders yet" />
    </Screen>
  );
}
