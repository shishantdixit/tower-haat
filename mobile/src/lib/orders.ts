import type { IconName } from '@/ui/icon';
import type { Order, OrderStatus, PaymentMethod, PaymentStatus } from '../api/types';

const customerLabels: Record<OrderStatus, string> = {
  Placed: 'Waiting for kitchen',
  Accepted: 'Accepted',
  Preparing: 'Being cooked',
  OutForDelivery: 'On the way',
  Delivered: 'Delivered',
  Rejected: 'Not accepted',
  Expired: 'Not accepted in time',
  CancelledByCustomer: 'Cancelled by you',
  CancelledByOwner: 'Cancelled by kitchen',
};

const ownerLabels: Record<OrderStatus, string> = {
  Placed: 'New',
  Accepted: 'Accepted',
  Preparing: 'Preparing',
  OutForDelivery: 'Out for delivery',
  Delivered: 'Delivered',
  Rejected: 'Rejected',
  Expired: 'Expired',
  CancelledByCustomer: 'Cancelled by customer',
  CancelledByOwner: 'Cancelled by you',
};

export const OPEN_STATUSES: OrderStatus[] = ['Placed', 'Accepted', 'Preparing', 'OutForDelivery'];

export const isOpen = (status: OrderStatus) => OPEN_STATUSES.includes(status);

export const statusLabel = (status: OrderStatus, view: 'customer' | 'owner' = 'customer') =>
  (view === 'owner' ? ownerLabels : customerLabels)[status];

/** The owner's next step for an open order, or null when there is none. */
export function nextStepLabel(status: OrderStatus): string | null {
  switch (status) {
    case 'Accepted':
      return 'Start preparing';
    case 'Preparing':
      return 'Out for delivery';
    case 'OutForDelivery':
      return 'Mark delivered';
    default:
      return null;
  }
}

/** Minutes left before an unaccepted order expires. */
export function minutesLeft(expiresAt: string | null, now = Date.now()): number | null {
  return expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60000)) : null;
}

/** How a payment reads to the customer and to the owner. */
export function paymentLabel(method: PaymentMethod, status: PaymentStatus, view: 'customer' | 'owner'): string {
  const customer = view === 'customer';
  switch (status) {
    case 'Pending':
      return method === 'Cod'
        ? customer
          ? 'Pay in cash on delivery'
          : 'Cash to collect'
        : customer
          ? 'Not paid yet'
          : 'UPI not paid yet';
    case 'CustomerMarkedPaid':
      return customer ? 'Paid · waiting for the kitchen to confirm' : 'Customer says paid';
    case 'Confirmed':
      return customer ? 'Paid' : 'UPI received';
    case 'Collected':
      return customer ? 'Paid in cash' : 'Cash collected';
    case 'Disputed':
      return customer ? 'The kitchen has not received this payment' : 'Not received';
    case 'Refunded':
      return 'Refunded';
  }
}

export const isSettled = (status: PaymentStatus) => status === 'Confirmed' || status === 'Collected';

export interface OrderState {
  icon: IconName;
  tone: 'primary' | 'green' | 'grey';
  title: string;
  text: string;
}

/** What the customer is told about where their order is, in plain words. */
export function orderState(o: Order, now = Date.now()): OrderState {
  const reason = o.history.at(-1)?.reason;
  switch (o.status) {
    case 'Placed': {
      const left = minutesLeft(o.expiresAt, now);
      return {
        icon: 'clock',
        tone: 'primary',
        title: `Waiting for ${o.businessName} to accept`,
        text:
          left === null
            ? 'Usually takes a few minutes.'
            : `If it is not accepted within ${left} min, it is cancelled automatically.`,
      };
    }
    case 'Accepted':
      return { icon: 'check-circle', tone: 'green', title: 'Order accepted', text: `${o.businessName} will start cooking soon.` };
    case 'Preparing':
      return { icon: 'chef-hat', tone: 'primary', title: 'Your food is being cooked', text: `Freshly made by ${o.businessName}.` };
    case 'OutForDelivery':
      return { icon: 'moped', tone: 'primary', title: 'On the way', text: `Coming to Tower ${o.tower}, Flat ${o.flat}.` };
    case 'Delivered':
      return { icon: 'check-circle', tone: 'green', title: 'Delivered', text: 'Enjoy your meal!' };
    case 'Rejected':
      return { icon: 'x-circle', tone: 'grey', title: 'Order not accepted', text: reason ?? `${o.businessName} could not take this order.` };
    case 'Expired':
      return { icon: 'clock', tone: 'grey', title: 'Not accepted in time', text: 'The kitchen did not respond, so the order was cancelled.' };
    case 'CancelledByCustomer':
      return { icon: 'x-circle', tone: 'grey', title: 'You cancelled this order', text: 'Nothing to pay.' };
    case 'CancelledByOwner':
      return { icon: 'x-circle', tone: 'grey', title: 'Cancelled by the kitchen', text: reason ?? 'The kitchen cancelled this order.' };
  }
}

/** The steps of a delivered order with the time each was reached, for the tracker. */
export const TRACK_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'Placed', label: 'Placed' },
  { status: 'Accepted', label: 'Accepted' },
  { status: 'Preparing', label: 'Cooking' },
  { status: 'OutForDelivery', label: 'On the way' },
  { status: 'Delivered', label: 'Delivered' },
];

export function trackSteps(o: Order) {
  const reached = new Map(o.history.map((h) => [h.status, h.at]));
  return TRACK_STEPS.map((step) => ({
    ...step,
    at: reached.get(step.status) ?? null,
    current: step.status === o.status && step.status !== 'Delivered',
  }));
}

/**
 * UPI apps on iPhone have their own link schemes; the standard upi:// link goes to whichever
 * app claims it. The query (pa, pn, am, cu, tn) is the same for all.
 */
export function upiAppLinks(link: string): { name: string; url: string }[] {
  const query = link.includes('?') ? link.slice(link.indexOf('?')) : '';
  return [
    { name: 'Google Pay', url: `gpay://upi/pay${query}` },
    { name: 'PhonePe', url: `phonepe://pay${query}` },
    { name: 'Paytm', url: `paytmmp://pay${query}` },
  ];
}
