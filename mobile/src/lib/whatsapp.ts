import type { Order, OwnerItem } from '../api/types';
import { rupees } from './format';

/** Opens WhatsApp with a message ready; the person picks the chat or group and taps send. */
export const whatsAppShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Opens a chat with one number with the message ready. */
export const whatsAppChatUrl = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** Today's menu as a WhatsApp post: dishes available today, prices, and the link to order in KBK. */
export function todaysMenuMessage(kitchenName: string, items: OwnerItem[], link: string): string {
  const today = items.filter((i) => !i.isHidden && i.isAvailableToday && !i.isSoldOut);
  const lines = today.map((i) => `${i.isVeg === false ? '🔴' : i.isVeg ? '🟢' : '•'} ${i.name} – ${rupees(i.price)}`);
  return [
    `🍛 *${kitchenName}* – aaj ka menu`,
    '',
    ...(lines.length ? lines : ['Menu coming soon']),
    '',
    `Order on KBK app 👉 ${link}`,
  ].join('\n');
}

/** Inviting people to the kitchen on KBK: for the society group, a status or a printed QR card. */
export function kitchenInviteMessage(kitchenName: string, link: string): string {
  return `${kitchenName} is now on KBK! See the menu and order to your flat: ${link}`;
}

export type CustomerUpdate = 'accepted' | 'cooking' | 'onTheWay' | 'delivered' | 'payment';

export const CUSTOMER_UPDATES: { kind: CustomerUpdate; label: string }[] = [
  { kind: 'accepted', label: 'Order accepted' },
  { kind: 'cooking', label: 'Being cooked' },
  { kind: 'onTheWay', label: 'On the way' },
  { kind: 'delivered', label: 'Delivered' },
  { kind: 'payment', label: 'Payment reminder' },
];

/** A ready message from the kitchen to the customer about their order. */
export function customerUpdateMessage(kind: CustomerUpdate, order: Order, kitchenName: string, upiId: string | null): string {
  const name = order.customerName.split(' ')[0] || 'there';
  const ref = `order #${order.orderNo}`;
  switch (kind) {
    case 'accepted':
      return `Hi ${name}, ${kitchenName} here. Your ${ref} (${rupees(order.total)}) is confirmed 👍`;
    case 'cooking':
      return `Hi ${name}, your ${ref} is being cooked now 🍳`;
    case 'onTheWay':
      return `Hi ${name}, your ${ref} is on the way to Tower ${order.tower}, Flat ${order.flat} 🛵`;
    case 'delivered':
      return `Hi ${name}, your ${ref} has been delivered. Enjoy your meal! 😊`;
    case 'payment':
      return upiId
        ? `Hi ${name}, please pay ${rupees(order.total)} for ${ref} to UPI ID ${upiId}. Thank you!`
        : `Hi ${name}, please keep ${rupees(order.total)} ready for ${ref}. Thank you!`;
  }
}
