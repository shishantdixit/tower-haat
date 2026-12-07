import { Empty, Screen } from '@/ui';

export default function Admin() {
  return (
    <Screen title="Admin" back={false}>
      <Empty icon="shield" title="Admin tools are coming" />
    </Screen>
  );
}
