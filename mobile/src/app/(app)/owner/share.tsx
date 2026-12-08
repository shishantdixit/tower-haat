import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Linking, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useMyKitchen } from '@/api/hooks';
import { useItems } from '@/api/owner';
import { kitchenLink } from '@/lib/links';
import { kitchenInviteMessage, todaysMenuMessage, whatsAppShareUrl } from '@/lib/whatsapp';
import { Button, Callout, Card, CardTitle, Row, Screen, Skeleton, Text, colors } from '@/ui';

const openWhatsApp = async (text: string) => {
  try {
    await Linking.openURL(whatsAppShareUrl(text));
  } catch {
    await Share.share({ message: text });
  }
};

/** Bringing WhatsApp customers to the app: today's menu for the group, the kitchen link and its QR code. */
export default function ShareKitchen() {
  const k = useMyKitchen().data;
  const items = useItems();
  const [copied, setCopied] = useState(false);

  if (!k) {
    return (
      <Screen title="Share your kitchen" back>
        <Skeleton height={300} />
      </Screen>
    );
  }
  const link = kitchenLink(k.id);
  const menu = todaysMenuMessage(k.name, items.data ?? [], link);

  return (
    <Screen title="Share your kitchen" back>
      {k.status !== 'Active' ? (
        <Callout tone="amber" icon="clock">
          The link works once the KBK team approves your kitchen.
        </Callout>
      ) : null}

      <Card style={{ gap: 12 }}>
        <CardTitle icon="whatsapp">Today’s menu for your WhatsApp group</CardTitle>
        <View style={{ padding: 12, borderRadius: 12, backgroundColor: '#E7F8EE' }}>
          <Text variant="small">{menu}</Text>
        </View>
        <Text variant="tiny" muted>
          Dishes switched off or sold out today are left out. Change them in Menu.
        </Text>
        <Button title="Share on WhatsApp" icon="whatsapp" kind="green" disabled={items.isPending} onPress={() => void openWhatsApp(menu)} />
      </Card>

      <Card style={{ gap: 12, alignItems: 'center' }}>
        <CardTitle icon="link">Your kitchen link and QR code</CardTitle>
        <View style={{ padding: 12, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
          <QRCode value={link} size={200} />
        </View>
        <Text variant="small" muted center>
          Customers scan this or tap the link to see your menu and order in KBK. Print it and stick it near your door or
          on your packets.
        </Text>
        <Text weight="bold" selectable center>
          {link}
        </Text>
        <Row gap={10}>
          <Button
            title={copied ? 'Copied' : 'Copy link'}
            icon={copied ? 'check' : 'copy'}
            kind="plain"
            size="small"
            onPress={async () => {
              await Clipboard.setStringAsync(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          />
          <Button
            title="Share link"
            icon="share-2"
            kind="outline"
            size="small"
            onPress={() => void Share.share({ message: kitchenInviteMessage(k.name, link) }).catch(() => Alert.alert('Could not share'))}
          />
        </Row>
      </Card>
    </Screen>
  );
}
