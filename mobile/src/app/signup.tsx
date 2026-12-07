import { ProfileForm } from '@/components/profile-form';
import { Brand, Screen, Text } from '@/ui';
import { View } from 'react-native';

export default function Signup() {
  return (
    <Screen>
      <View style={{ gap: 6, marginTop: 8 }}>
        <Brand size={40} />
        <Text variant="title" style={{ marginTop: 18 }}>
          Where should we deliver?
        </Text>
        <Text muted>Tell us your name and flat. Kitchens deliver right to your door.</Text>
      </View>
      <ProfileForm mode="signup" />
    </Screen>
  );
}
