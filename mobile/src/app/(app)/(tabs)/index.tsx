import { Redirect } from 'expo-router';
import { useSession } from '@/auth/session';
import { Empty, Screen } from '@/ui';

export default function Home() {
  const user = useSession((s) => s.user);
  if (!user?.profile && user?.isPlatformAdmin) {
    return <Redirect href="/admin" />;
  }
  return (
    <Screen>
      <Empty icon="chef-hat" title="Kitchens are coming" text="The kitchen list arrives in the next update." />
    </Screen>
  );
}
