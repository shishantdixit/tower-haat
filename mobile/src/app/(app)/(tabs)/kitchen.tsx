import { Empty, Screen } from '@/ui';

export default function Kitchen() {
  return (
    <Screen title="My kitchen" back={false}>
      <Empty icon="chef-hat" title="Kitchen tools are coming" />
    </Screen>
  );
}
