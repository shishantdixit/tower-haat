import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BusinessCard } from '@/api/types';
import { rupees, time12 } from '@/lib/format';
import { Icon, KitchenArt, Pill, Row, Text, colors, radius, shadow } from '@/ui';

function hours(b: BusinessCard) {
  if (b.opensAt === b.closesAt) {
    return 'Open all day';
  }
  return b.isOpenNow ? `Till ${time12(b.closesAt)}` : `${time12(b.opensAt)} – ${time12(b.closesAt)}`;
}

function closedText(b: BusinessCard) {
  return b.isOpenNow ? 'Not taking more orders today' : `Closed · opens ${time12(b.opensAt)}`;
}

/** A kitchen on the home screen: photo, dishes, hours and charges (or where it is, if it does not deliver here). */
export function KitchenCard({ kitchen: b }: { kitchen: BusinessCard }) {
  const dimmed = b.deliversToYou && !b.isAcceptingOrders;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={b.name}
      onPress={() => router.push(`/kitchens/${b.id}`)}
      style={({ pressed }) => [styles.card, shadow.md, pressed && { opacity: 0.92 }]}
    >
      <View style={styles.media}>
        {b.coverPhotoUrl ? (
          <Image source={b.coverPhotoUrl} style={[styles.fill, dimmed && styles.dim]} contentFit="cover" transition={150} />
        ) : (
          <KitchenArt name={b.name} style={[styles.fill, dimmed && styles.dim]} />
        )}
        {b.isPureVeg ? (
          <Pill tone="green" icon="leaf" style={styles.tag}>
            Pure veg
          </Pill>
        ) : null}
        {dimmed ? (
          <View style={styles.state}>
            <Text variant="small" weight="bold" color="#fff">
              {closedText(b)}
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <Text variant="heading" numberOfLines={1}>
          {b.name}
        </Text>
        <Text variant="small" muted numberOfLines={1} style={{ marginBottom: 8 }}>
          {b.dishes.length ? b.dishes.slice(0, 4).join(' · ') : b.categoryName}
        </Text>
        {b.deliversToYou ? (
          <Row gap={10} style={{ flexWrap: 'wrap' }}>
            <Row gap={4}>
              <Icon name="clock" size={13} color={colors.text} />
              <Text variant="small" weight="semibold">
                {hours(b)}
              </Text>
            </Row>
            <Text variant="small" color={colors.faint}>
              •
            </Text>
            <Text variant="small" weight="semibold">
              {b.deliveryCharge > 0 ? `${rupees(b.deliveryCharge)} delivery` : 'Free delivery'}
            </Text>
            {b.minOrderValue > 0 ? (
              <>
                <Text variant="small" color={colors.faint}>
                  •
                </Text>
                <Text variant="small" weight="semibold">
                  Min {rupees(b.minOrderValue)}
                </Text>
              </>
            ) : null}
          </Row>
        ) : (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            <Row gap={4}>
              <Icon name="map-pin" size={13} color={colors.muted} />
              <Text variant="small" muted>
                {b.homeSocietyName}
                {b.deliverySocietyCount > 1 ? ` + ${b.deliverySocietyCount - 1} more` : ''}
              </Text>
            </Row>
            {b.hasRequestedDelivery ? (
              <Pill tone="green" icon="check">
                You asked them to deliver
              </Pill>
            ) : (
              <Pill tone="primary" icon="send">
                Ask to deliver here
              </Pill>
            )}
          </Row>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderRadius: radius.xl, backgroundColor: colors.surface },
  media: { height: 172, backgroundColor: colors.border },
  fill: { width: '100%', height: '100%' },
  dim: { opacity: 0.55 },
  tag: { position: 'absolute', top: 12, left: 12, backgroundColor: '#fff' },
  state: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(28,27,31,0.72)',
  },
  body: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14 },
});
