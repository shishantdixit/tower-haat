import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { cartCount, cartSubtotal, useCart } from '@/cart/cart';
import { rupees } from '@/lib/format';
import { Icon, Text, colors, shadow } from '@/ui';

/** Floats above the tab bar while the cart has items: count, amount and a way to checkout. */
export function CartBar({ kitchenId }: { kitchenId?: string }) {
  const cart = useCart((s) => s.cart);
  const count = cartCount(cart);
  if (!cart || count === 0) {
    return null;
  }
  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View cart, ${count} items, ${rupees(cartSubtotal(cart))}`}
        onPress={() => router.push('/checkout')}
        style={({ pressed }) => [styles.bar, shadow.lg, pressed && { opacity: 0.9 }]}
      >
        <View style={{ flex: 1 }}>
          <Text weight="extrabold" color="#fff">
            {count} item{count === 1 ? '' : 's'} · {rupees(cartSubtotal(cart))}
          </Text>
          <Text variant="tiny" color="rgba(255,255,255,0.85)" numberOfLines={1}>
            {cart.businessId === kitchenId ? 'Delivery to your flat' : `From ${cart.businessName}`}
          </Text>
        </View>
        <Text weight="extrabold" color="#fff">
          View cart
        </Text>
        <Icon name="shopping-bag" size={18} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 12 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: colors.green,
  },
});
