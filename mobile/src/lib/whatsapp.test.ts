import type { Order, OwnerItem } from '../api/types';
import { customerUpdateMessage, todaysMenuMessage, whatsAppChatUrl } from './whatsapp';

const item = (name: string, extra: Partial<OwnerItem> = {}): OwnerItem => ({
  id: name,
  name,
  description: null,
  price: 120,
  isVeg: true,
  dailyLimit: null,
  isAvailableToday: true,
  isHidden: false,
  sortOrder: 0,
  photoUrl: null,
  soldToday: 0,
  isSoldOut: false,
  ...extra,
});

describe('WhatsApp messages', () => {
  it('lists only dishes available today, with the order link', () => {
    const text = todaysMenuMessage(
      "Asha's Rasoi",
      [item('Thali'), item('Chicken curry', { isVeg: false, price: 220 }), item('Off today', { isAvailableToday: false }), item('Hidden', { isHidden: true }), item('Gone', { isSoldOut: true })],
      'https://kbk-haat.runasp.net/k/1',
    );
    expect(text).toContain("*Asha's Rasoi* – aaj ka menu");
    expect(text).toContain('🟢 Thali – ₹120');
    expect(text).toContain('🔴 Chicken curry – ₹220');
    expect(text).not.toMatch(/Off today|Hidden|Gone/);
    expect(text).toContain('https://kbk-haat.runasp.net/k/1');
  });

  it('writes order updates and payment reminders for the customer', () => {
    const order = { orderNo: 7, total: 280, customerName: 'Meera Joshi', tower: 'K', flat: '1002' } as Order;
    expect(customerUpdateMessage('onTheWay', order, 'Asha', null)).toBe('Hi Meera, your order #7 is on the way to Tower K, Flat 1002 🛵');
    expect(customerUpdateMessage('payment', order, 'Asha', 'asha@okaxis')).toContain('₹280 for order #7 to UPI ID asha@okaxis');
    expect(whatsAppChatUrl('+91 98765 00111', 'hi')).toBe('https://wa.me/919876500111?text=hi');
  });
});
