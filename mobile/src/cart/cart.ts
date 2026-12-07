import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const MAX_QUANTITY = 50;

export interface CartLine {
  itemId: string;
  name: string;
  price: number;
  isVeg: boolean | null;
  quantity: number;
}

export interface Cart {
  businessId: string;
  businessName: string;
  lines: CartLine[];
  /** Sent with checkout so a repeated tap returns the same order; renewed whenever the cart changes. */
  checkoutKey: string;
}

type CartState = {
  cart: Cart | null;
  add: (business: { id: string; name: string }, item: Omit<CartLine, 'quantity'>) => void;
  setQuantity: (itemId: string, quantity: number) => void;
  clear: () => void;
};

const fresh = (cart: Cart | null): Cart | null =>
  cart && cart.lines.length ? { ...cart, checkoutKey: randomUUID() } : null;

/** C-05: one kitchen per cart, kept on the phone so it survives closing the app. */
export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      cart: null,
      add: (business, item) => {
        const current = get().cart;
        const cart: Cart =
          current && current.businessId === business.id
            ? current
            : { businessId: business.id, businessName: business.name, lines: [], checkoutKey: '' };
        const existing = cart.lines.find((l) => l.itemId === item.itemId);
        const lines = existing
          ? cart.lines.map((l) => (l === existing ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + 1) } : l))
          : [...cart.lines, { ...item, quantity: 1 }];
        set({ cart: fresh({ ...cart, lines }) });
      },
      setQuantity: (itemId, quantity) => {
        const cart = get().cart;
        if (!cart) {
          return;
        }
        const lines = cart.lines
          .map((l) => (l.itemId === itemId ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l))
          .filter((l) => l.quantity > 0);
        set({ cart: fresh({ ...cart, lines }) });
      },
      clear: () => set({ cart: null }),
    }),
    { name: 'kbk.cart', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ cart: s.cart }) },
  ),
);

export const cartCount = (cart: Cart | null) => cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
export const cartSubtotal = (cart: Cart | null) => cart?.lines.reduce((sum, l) => sum + l.price * l.quantity, 0) ?? 0;
export const quantityOf = (cart: Cart | null, itemId: string) =>
  cart?.lines.find((l) => l.itemId === itemId)?.quantity ?? 0;

/** True when adding from this kitchen would replace a cart from another one. */
export const belongsToAnother = (cart: Cart | null, businessId: string) =>
  cart !== null && cart.businessId !== businessId && cart.lines.length > 0;
