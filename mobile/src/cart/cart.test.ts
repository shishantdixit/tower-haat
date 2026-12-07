import { MAX_QUANTITY, belongsToAnother, cartCount, cartSubtotal, quantityOf, useCart } from './cart';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `key-${++n}` };
});

const asha = { id: 'k1', name: "Asha's Rasoi" };
const thali = { itemId: 't', name: 'Thali', price: 160, isVeg: true };
const chai = { itemId: 'c', name: 'Chai', price: 25, isVeg: true };

describe('cart', () => {
  beforeEach(() => useCart.getState().clear());

  it('adds, counts and totals lines from one kitchen', () => {
    const { add } = useCart.getState();
    add(asha, thali);
    add(asha, thali);
    add(asha, chai);
    const cart = useCart.getState().cart;
    expect(cartCount(cart)).toBe(3);
    expect(cartSubtotal(cart)).toBe(345);
    expect(quantityOf(cart, 't')).toBe(2);
  });

  it('starts over when adding from another kitchen', () => {
    const { add } = useCart.getState();
    add(asha, thali);
    expect(belongsToAnother(useCart.getState().cart, 'k2')).toBe(true);
    add({ id: 'k2', name: 'Punjabi Tadka' }, chai);
    expect(useCart.getState().cart?.businessName).toBe('Punjabi Tadka');
    expect(cartCount(useCart.getState().cart)).toBe(1);
  });

  it('renews the checkout key on every change and empties at zero', () => {
    const { add, setQuantity } = useCart.getState();
    add(asha, thali);
    const first = useCart.getState().cart?.checkoutKey;
    setQuantity('t', 3);
    expect(useCart.getState().cart?.checkoutKey).not.toBe(first);
    setQuantity('t', MAX_QUANTITY + 10);
    expect(quantityOf(useCart.getState().cart, 't')).toBe(MAX_QUANTITY);
    setQuantity('t', 0);
    expect(useCart.getState().cart).toBeNull();
  });
});
