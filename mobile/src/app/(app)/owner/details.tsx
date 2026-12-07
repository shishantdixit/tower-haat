import { KitchenForm } from '@/components/kitchen-form';
import { Screen } from '@/ui';

export default function KitchenDetails() {
  return (
    <Screen title="Kitchen details" back>
      <KitchenForm mode="edit" />
    </Screen>
  );
}
