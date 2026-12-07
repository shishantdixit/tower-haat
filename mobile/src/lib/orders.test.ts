import type { Order } from '../api/types';
import { minutesLeft, nextStepLabel, orderState, paymentLabel, trackSteps, upiAppLinks } from './orders';

const order = (status: Order['status'], extra: Partial<Order> = {}): Order =>
  ({
    id: 'o',
    orderNo: 1,
    businessId: 'b',
    businessName: "Asha's Rasoi",
    businessWhatsAppUrl: '',
    status,
    placedAt: '2026-12-07T14:00:00Z',
    expiresAt: '2026-12-07T14:30:00Z',
    preferredTime: null,
    note: null,
    customerName: 'Ravi',
    customerPhone: '+919800000002',
    societyName: 'Ace Divino',
    tower: 'B',
    flat: '1104',
    items: [],
    subtotal: 120,
    deliveryCharge: 0,
    total: 120,
    paymentMethod: 'Upi',
    payment: { status: 'Pending', utr: null, markedPaidAt: null, settledAt: null, refundedAt: null, note: null, upi: null },
    history: [{ status: 'Placed', reason: null, at: '2026-12-07T14:00:00Z' }],
    ...extra,
  }) as Order;

describe('order rules', () => {
  it('counts down to expiry, never below zero', () => {
    expect(minutesLeft('2026-12-07T14:30:00Z', Date.parse('2026-12-07T14:00:50Z'))).toBe(30);
    expect(minutesLeft('2026-12-07T14:30:00Z', Date.parse('2026-12-07T15:00:00Z'))).toBe(0);
  });

  it('tells the customer where the order is', () => {
    expect(orderState(order('Placed'), Date.parse('2026-12-07T14:10:00Z')).text).toContain('20 min');
    expect(orderState(order('OutForDelivery')).text).toBe('Coming to Tower B, Flat 1104.');
    const rejected = order('Rejected', {
      history: [{ status: 'Rejected', reason: 'Out of paneer today', at: '2026-12-07T14:05:00Z' }],
    });
    expect(orderState(rejected).text).toBe('Out of paneer today');
  });

  it('marks reached steps and the current one', () => {
    const steps = trackSteps(
      order('Preparing', {
        history: [
          { status: 'Placed', reason: null, at: '2026-12-07T14:00:00Z' },
          { status: 'Accepted', reason: null, at: '2026-12-07T14:02:00Z' },
          { status: 'Preparing', reason: null, at: '2026-12-07T14:05:00Z' },
        ],
      }),
    );
    expect(steps.map((s) => [s.label, !!s.at, s.current])).toEqual([
      ['Placed', true, false],
      ['Accepted', true, false],
      ['Cooking', true, true],
      ['On the way', false, false],
      ['Delivered', false, false],
    ]);
  });

  it('names the owner’s next step and payment states', () => {
    expect(nextStepLabel('Accepted')).toBe('Start preparing');
    expect(nextStepLabel('Delivered')).toBeNull();
    expect(paymentLabel('Cod', 'Pending', 'owner')).toBe('Cash to collect');
    expect(paymentLabel('Upi', 'CustomerMarkedPaid', 'customer')).toContain('waiting for the kitchen');
  });

  it('builds UPI app links with the same payment details', () => {
    const links = upiAppLinks('upi://pay?pa=asha%40okaxis&am=160.00&cu=INR');
    expect(links[0].url).toBe('gpay://upi/pay?pa=asha%40okaxis&am=160.00&cu=INR');
    expect(links.map((l) => l.name)).toEqual(['Google Pay', 'PhonePe', 'Paytm']);
  });
});
