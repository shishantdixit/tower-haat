import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNewOrderBanner } from '@/realtime/realtime';
import { Icon, Text, colors, shadow } from '@/ui';

/** B-05: a new order arrives while the owner has the app open: banner with a buzz, tap to open it. */
export function NewOrderBanner() {
  const insets = useSafeAreaInsets();
  const orderId = useNewOrderBanner((s) => s.orderId);
  const show = useNewOrderBanner((s) => s.show);

  useEffect(() => {
    if (!orderId) {
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    const timer = setTimeout(() => show(null), 60_000);
    return () => clearTimeout(timer);
  }, [orderId, show]);

  if (!orderId) {
    return null;
  }
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <Pressable
        accessibilityRole="alert"
        onPress={() => {
          show(null);
          router.push(`/owner/order/${orderId}`);
        }}
        style={[styles.banner, shadow.lg]}
      >
        <View style={styles.bell}>
          <Icon name="bell" size={20} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text weight="extrabold" color="#fff">
            New order!
          </Text>
          <Text variant="small" color="rgba(255,255,255,0.8)">
            Tap to view and accept
          </Text>
        </View>
        <Icon name="chevron-right" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, zIndex: 50 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: colors.text },
  bell: { padding: 8, borderRadius: 20, backgroundColor: colors.primary },
});
