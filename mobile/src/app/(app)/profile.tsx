import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { errorMessage } from '@/api/client';
import { deleteAccount } from '@/auth/session';
import { ProfileForm } from '@/components/profile-form';
import { Button, Card, Screen, Text, colors } from '@/ui';

export default function EditProfile() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remove = () =>
    Alert.alert('Delete your KBK account?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            await deleteAccount();
            router.replace('/');
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <Screen title="Edit profile" back>
      <ProfileForm mode="edit" />
      <Card style={{ gap: 8 }}>
        <Text variant="subheading">Delete my account</Text>
        <Text variant="small" muted>
          Removes your name, phone and flat from KBK and signs you out. Past orders keep the details written on them for
          the kitchens’ records. You cannot delete it while you run a kitchen or have orders on the way.
        </Text>
        {error ? <Text color={colors.danger}>{error}</Text> : null}
        <Button title="Delete my account" kind="danger" icon="trash-2" busy={busy} onPress={remove} />
      </Card>
    </Screen>
  );
}
