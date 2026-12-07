import { useState } from 'react';
import { Linking } from 'react-native';
import { enablePush, pushSupported, usePush } from '@/notifications/push';
import { Button, Callout } from '@/ui';

/** Asks for notifications where they matter: order updates for customers, new orders for kitchens. */
export function NotificationsCard({ what = 'order updates' }: { what?: string }) {
  const permission = usePush((s) => s.permission);
  const [busy, setBusy] = useState(false);

  if (!pushSupported || permission === 'granted' || permission === 'unknown') {
    return null;
  }
  if (permission === 'denied') {
    return (
      <Callout
        tone="neutral"
        icon="bell-off"
        title="Notifications are off"
        action={<Button title="Open settings" kind="plain" size="small" onPress={() => void Linking.openSettings()} />}
      >
        {`Turn them on in your phone's settings to get ${what}.`}
      </Callout>
    );
  }
  return (
    <Callout
      icon="bell"
      title="Turn on notifications"
      action={
        <Button
          title="Turn on"
          size="small"
          busy={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await enablePush();
            } finally {
              setBusy(false);
            }
          }}
        />
      }
    >
      {`Get ${what} even when KBK is closed.`}
    </Callout>
  );
}
