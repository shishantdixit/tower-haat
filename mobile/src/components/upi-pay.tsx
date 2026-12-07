import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useOrderAction } from '@/api/customer';
import { errorMessage } from '@/api/client';
import type { UpiPayment } from '@/api/types';
import { rupees } from '@/lib/format';
import { upiAppLinks } from '@/lib/orders';
import { Button, Field, Row, Text, colors } from '@/ui';

/**
 * C-08: pay the kitchen directly. On Android the UPI link opens the phone's chooser of UPI apps;
 * on iPhone each app has its own link. The QR code and the UPI ID to copy always work too.
 */
export function UpiPay({ orderId, upi }: { orderId: string; upi: UpiPayment }) {
  const action = useOrderAction(orderId);
  const [utr, setUtr] = useState('');
  const [copied, setCopied] = useState(false);

  const open = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No UPI app found', 'Scan the QR code from another phone, or copy the UPI ID.');
    }
  };

  return (
    <View style={{ gap: 14 }}>
      {Platform.OS === 'ios' ? (
        <View style={{ gap: 8 }}>
          <Text variant="small" muted>
            Pay {rupees(upi.amount)} with
          </Text>
          <Row gap={8}>
            {upiAppLinks(upi.link).map((app) => (
              <Button key={app.name} title={app.name} kind="outline" size="small" style={{ flex: 1 }} onPress={() => void open(app.url)} />
            ))}
          </Row>
        </View>
      ) : (
        <Button title={`Pay ${rupees(upi.amount)} with a UPI app`} size="large" icon="qrcode" onPress={() => void open(upi.link)} />
      )}

      <View style={{ alignItems: 'center', gap: 8, padding: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, borderRadius: 14 }}>
        <QRCode value={upi.link} size={176} />
        <Text variant="small" muted center>
          Or scan with any UPI app to pay {upi.payeeName}
        </Text>
      </View>

      <Row gap={12}>
        <View style={{ flex: 1 }}>
          <Text variant="tiny" muted>
            UPI ID
          </Text>
          <Text weight="bold" selectable>
            {upi.upiId}
          </Text>
        </View>
        <Button
          title={copied ? 'Copied' : 'Copy'}
          icon={copied ? 'check' : 'copy'}
          kind="plain"
          size="small"
          onPress={async () => {
            await Clipboard.setStringAsync(upi.upiId);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        />
      </Row>

      <View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Text weight="bold">Paid already? Let the kitchen know</Text>
        <Field
          label="UTR / reference number (optional)"
          value={utr}
          onChangeText={setUtr}
          keyboardType="number-pad"
          maxLength={35}
          placeholder="12-digit number from your UPI app"
        />
        <Button
          title="I've paid"
          kind="green"
          icon="check"
          busy={action.isPending}
          onPress={() =>
            action.mutate(
              { kind: 'paid', utr: utr.trim() || null },
              { onError: (e) => Alert.alert('Could not update', errorMessage(e)) },
            )
          }
        />
      </View>
    </View>
  );
}
