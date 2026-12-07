import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKitchen, useRequestDelivery } from '@/api/customer';
import { errorMessage } from '@/api/client';
import type { BusinessPage, MenuItem } from '@/api/types';
import { useSession } from '@/auth/session';
import { MAX_QUANTITY, belongsToAnother, quantityOf, useCart } from '@/cart/cart';
import { CartBar } from '@/components/cart-bar';
import { rupees, time12 } from '@/lib/format';
import {
  BackButton,
  Button,
  Callout,
  Card,
  Icon,
  KitchenArt,
  Pill,
  RoundButton,
  Row,
  Screen,
  Skeleton,
  Stepper,
  Switch,
  Text,
  VegMark,
  colors,
  radius,
  shadow,
} from '@/ui';

/** C-03 kitchen page, C-04 menu with sold-out state, C-05 adding to the cart; or asking it to deliver here. */
export default function KitchenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const kitchen = useKitchen(id);

  if (kitchen.isPending) {
    return (
      <Screen title="Kitchen" back>
        <Skeleton height={220} />
        <Skeleton height={160} />
      </Screen>
    );
  }
  if (kitchen.isError) {
    return (
      <Screen title="Kitchen" back>
        <Callout tone="danger" icon="alert-triangle" title="Could not open this kitchen">
          {errorMessage(kitchen.error)}
        </Callout>
      </Screen>
    );
  }
  return <Kitchen page={kitchen.data} refreshing={kitchen.isRefetching} onRefresh={() => void kitchen.refetch()} />;
}

function Kitchen({ page: p, refreshing, onRefresh }: { page: BusinessPage; refreshing: boolean; onRefresh: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const society = useSession((s) => s.user?.profile?.societyName ?? 'your society');
  const cart = useCart((s) => s.cart);
  const add = useCart((s) => s.add);
  const setQuantity = useCart((s) => s.setQuantity);
  const request = useRequestDelivery(p.id);
  const [vegOnly, setVegOnly] = useState(false);

  const pureVeg = p.items.length > 0 && p.items.every((i) => i.isVeg === true);
  const mixed = p.items.some((i) => i.isVeg === true) && p.items.some((i) => i.isVeg !== true);
  const items = vegOnly ? p.items.filter((i) => i.isVeg === true) : p.items;
  const canOrder = p.isAcceptingOrders && !p.isOwnerPreview;

  const addItem = (item: MenuItem) => {
    const go = () => add({ id: p.id, name: p.name }, { itemId: item.id, name: item.name, price: item.price, isVeg: item.isVeg });
    if (belongsToAnother(cart, p.id)) {
      Alert.alert('Start a new cart?', `Your cart has items from ${cart?.businessName}. Clear it and add this instead?`, [
        { text: 'Keep cart', style: 'cancel' },
        { text: 'Start new', onPress: go },
      ]);
    } else {
      go();
    }
  };

  const status =
    p.opensAt === p.closesAt
      ? p.isOpenNow
        ? 'Open all day'
        : 'Closed today'
      : p.isOpenNow
        ? `Open now · till ${time12(p.closesAt)}`
        : `Closed · opens ${time12(p.opensAt)}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen edgeToEdge padded={false} refreshing={refreshing} onRefresh={onRefresh}>
        <View style={styles.hero}>
          {p.photoUrls.length ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {p.photoUrls.map((url) => (
                <Image key={url} source={url} style={{ width, height: 280 }} contentFit="cover" transition={150} />
              ))}
            </ScrollView>
          ) : (
            <KitchenArt name={p.name} initialSize={72} style={{ width, height: 280 }} />
          )}
          <View style={[styles.heroButtons, { top: insets.top + 8 }]}>
            <BackButton floating />
            <RoundButton
              floating
              icon="whatsapp"
              label="Chat on WhatsApp"
              color={colors.whatsapp}
              onPress={() => void Linking.openURL(p.whatsAppUrl)}
            />
          </View>
          {p.photoUrls.length > 1 ? (
            <Pill tone="dark" icon="image" style={styles.count}>
              {`${p.photoUrls.length} photos`}
            </Pill>
          ) : null}
        </View>

        <View style={styles.content}>
          <Card style={[styles.info, shadow.md]}>
            {p.isOwnerPreview ? (
              <Callout tone="amber" icon="eye">
                Preview: customers see this page once your kitchen is approved.
              </Callout>
            ) : null}
            <Text variant="title">{p.name}</Text>
            <Row gap={6} style={{ flexWrap: 'wrap' }}>
              <Text variant="small" muted>
                {p.categoryName} · {p.homeSocietyName}
              </Text>
              {pureVeg ? (
                <Pill tone="green" icon="leaf">
                  Pure veg
                </Pill>
              ) : null}
            </Row>
            <Row gap={8}>
              <View style={[styles.dot, { backgroundColor: p.isOpenNow ? colors.green : colors.danger }]} />
              <Text variant="small" weight="bold" color={p.isOpenNow ? colors.green : colors.danger}>
                {status}
              </Text>
            </Row>
            {p.orderingEnabled && p.deliversToYou ? (
              <View style={styles.facts}>
                <Fact label="Delivery" value={p.deliveryCharge > 0 ? rupees(p.deliveryCharge) : 'Free'} />
                <Fact label="Min order" value={p.minOrderValue > 0 ? rupees(p.minOrderValue) : 'None'} />
                <Fact label="Last order" value={p.acceptOrdersUntil ? time12(p.acceptOrdersUntil) : 'Till close'} last />
              </View>
            ) : null}
            {p.description ? (
              <Text variant="small" muted>
                {p.description}
              </Text>
            ) : null}
            {p.fssaiNumber ? (
              <Row gap={6}>
                <Icon name="shield" size={14} color={colors.faint} />
                <Text variant="tiny" color={colors.faint}>
                  FSSAI licence {p.fssaiNumber}
                </Text>
              </Row>
            ) : null}
          </Card>

          {p.orderingEnabled && !p.deliversToYou && !p.isOwnerPreview ? (
            <Card style={{ gap: 12 }} tone="primary">
              <Row gap={10}>
                <Icon name="send" size={20} color={colors.primary} />
                <Text variant="subheading" style={{ flex: 1 }}>
                  {p.name} doesn’t deliver to {society} yet
                </Text>
              </Row>
              <Text variant="small" muted>
                Delivers to {p.deliverySocieties.join(', ')}. Ask them to deliver to {society}: the kitchen sees how many
                neighbours asked, and you get a notification when they start.
              </Text>
              {p.hasRequestedDelivery ? (
                <Callout tone="green" icon="check-circle" title="You asked them to deliver here">
                  We’ll let you know when they start.
                </Callout>
              ) : (
                <Button
                  title={`Ask to deliver to ${society}`}
                  icon="send"
                  busy={request.isPending}
                  onPress={() =>
                    request.mutate(undefined, {
                      onError: (e) => Alert.alert('Could not send', errorMessage(e)),
                    })
                  }
                />
              )}
            </Card>
          ) : null}

          {p.orderingEnabled && p.deliversToYou && !p.isAcceptingOrders && p.items.length && !p.isOwnerPreview ? (
            <Callout tone="amber" icon="clock" title={p.isOpenNow ? 'Not taking more orders today' : 'Closed right now'}>
              {p.isOpenNow
                ? 'Have a look at the menu and order next time.'
                : `Orders open at ${time12(p.opensAt)}. You can look at the menu meanwhile.`}
            </Callout>
          ) : null}

          {p.orderingEnabled ? (
            <View>
              <Row style={{ justifyContent: 'space-between', marginTop: 8 }}>
                <Text variant="heading">
                  Menu{' '}
                  <Text variant="small" muted>
                    {p.items.length} items
                  </Text>
                </Text>
                {mixed ? (
                  <Row gap={8}>
                    <Text variant="small" weight="bold" color={colors.green}>
                      Veg only
                    </Text>
                    <Switch value={vegOnly} onChange={setVegOnly} label="Veg only" />
                  </Row>
                ) : null}
              </Row>
              {p.items.length === 0 ? (
                <Text muted style={{ marginTop: 12 }}>
                  The menu is being prepared. Check back soon.
                </Text>
              ) : null}
              {items.map((item) => (
                <Dish
                  key={item.id}
                  item={item}
                  canOrder={canOrder}
                  quantity={quantityOf(cart, item.id)}
                  onAdd={() => addItem(item)}
                  onChange={(q) => setQuantity(item.id, q)}
                />
              ))}
            </View>
          ) : null}

          <Button
            title={p.orderingEnabled ? 'Questions? Chat with the kitchen' : 'Enquire on WhatsApp'}
            kind="plain"
            icon="whatsapp"
            onPress={() => void Linking.openURL(p.whatsAppUrl)}
            style={{ marginTop: 8 }}
          />
        </View>
      </Screen>
      <CartBar kitchenId={p.id} />
    </View>
  );
}

function Fact({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.fact, !last && styles.factDivider]}>
      <Text variant="tiny" muted>
        {label}
      </Text>
      <Text weight="extrabold">{value}</Text>
    </View>
  );
}

function Dish({
  item,
  canOrder,
  quantity,
  onAdd,
  onChange,
}: {
  item: MenuItem;
  canOrder: boolean;
  quantity: number;
  onAdd: () => void;
  onChange: (quantity: number) => void;
}) {
  const limit = Math.min(MAX_QUANTITY, item.remainingToday ?? MAX_QUANTITY);
  const showControl = canOrder && !item.isSoldOut;
  return (
    <View style={styles.dish}>
      <View style={{ flex: 1, gap: 4 }}>
        <VegMark isVeg={item.isVeg} />
        <Text variant="subheading" style={item.isSoldOut && styles.faded}>
          {item.name}
        </Text>
        <Text weight="bold" style={item.isSoldOut && styles.faded}>
          {rupees(item.price)}
        </Text>
        {item.description ? (
          <Text variant="small" muted numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
        {item.isSoldOut ? (
          <Pill tone="danger" style={{ marginTop: 4 }}>
            Sold out today
          </Pill>
        ) : item.remainingToday !== null && item.remainingToday <= 5 ? (
          <Pill tone="amber" icon="fire" style={{ marginTop: 4 }}>
            {`Only ${item.remainingToday} left today`}
          </Pill>
        ) : null}
      </View>
      <View style={styles.side}>
        {item.photoUrl ? (
          <Image
            source={item.photoUrl}
            style={[styles.photo, item.isSoldOut && { opacity: 0.4 }]}
            contentFit="cover"
            transition={150}
          />
        ) : null}
        {showControl ? (
          <View style={[styles.control, item.photoUrl ? styles.overlap : null]}>
            {quantity === 0 ? (
              <Button title="ADD" kind="add" size="small" onPress={onAdd} style={styles.add} />
            ) : (
              <Stepper value={quantity} max={limit} solid onChange={onChange} label={item.name} />
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { height: 280, backgroundColor: colors.border },
  heroButtons: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  count: { position: 'absolute', right: 12, bottom: 44 },
  content: { paddingHorizontal: 16, gap: 16 },
  info: { marginTop: -36, gap: 8, borderRadius: radius.xl },
  dot: { width: 8, height: 8, borderRadius: 4 },
  facts: {
    flexDirection: 'row',
    marginVertical: 6,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  fact: { flex: 1, alignItems: 'center' },
  factDivider: { borderRightWidth: 1, borderRightColor: colors.border },
  dish: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  faded: { opacity: 0.5 },
  side: { width: 124, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 124, height: 112, borderRadius: 14 },
  control: { alignItems: 'center' },
  overlap: { marginTop: -20 },
  add: { minWidth: 100, borderRadius: 10, ...shadow.md },
});
