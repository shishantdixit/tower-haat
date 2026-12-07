import { KitchenForm } from '@/components/kitchen-form';
import { Callout, Screen } from '@/ui';

export default function RegisterKitchen() {
  return (
    <Screen title="Start your kitchen" back>
      <Callout icon="info" title="How it works">
        Tell us about your kitchen. The KBK team approves it, usually within a day. Meanwhile add your menu, photos and
        the societies you deliver to.
      </Callout>
      <KitchenForm mode="register" />
    </Screen>
  );
}
