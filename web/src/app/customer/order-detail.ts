import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { RealtimeService } from '../core/realtime/realtime.service';
import { NotifyCard } from '../shared/notify-card';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../core/api/errors';
import { Order } from '../core/api/models';
import { OrderApi } from '../core/api/order.api';
import { isOpen, minutesLeft } from '../shared/order-status';
import { OrderView } from '../shared/order-view';
import { PaymentLabelPipe, isSettled } from '../shared/payment-status';
import { Icon, IconName } from '../shared/icon';
import { OrderTracker } from '../shared/order-tracker';
import { PageHeader } from '../shared/page-header';
import { RupeesPipe } from '../shared/formatting';
import { UpiPay } from './upi-pay';
import { pollWhileVisible } from '../shared/poll';

/** C-07 order status and timeline; C-08 payment; C-09 cancel while it is still waiting to be accepted. */
@Component({
  selector: 'app-order-detail',
  imports: [
    RouterLink,
    OrderView,
    PaymentLabelPipe,
    RupeesPipe,
    UpiPay,
    NotifyCard,
    Icon,
    OrderTracker,
    PageHeader,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (order(); as o) {
      <app-page-header
        [title]="'Order #' + o.orderNo"
        [subtitle]="o.businessName"
        back="/customer/orders"
        backLabel="Your orders"
      />

      @let st = state();
      <section class="card hero" [class]="'tone-' + st.tone">
        <div class="headline">
          <span class="badge"><app-icon [name]="st.icon" [size]="26" /></span>
          <div>
            <h2>{{ st.title }}</h2>
            <p>{{ st.text }}</p>
          </div>
        </div>
        @if (isOpen(o.status) || o.status === 'Delivered') {
          <app-order-tracker [order]="o" />
        }
      </section>

      @if (isOpen(o.status)) {
        <app-notify-card what="updates on this order" />
      }

      <section class="card payment" [class.attention]="o.payment.upi">
        <h2 class="card-title">
          <app-icon [name]="o.paymentMethod === 'Upi' ? 'qr' : 'cash'" />
          {{ o.paymentMethod === 'Upi' ? 'Pay by UPI' : 'Cash on delivery' }}
          <span class="pill" [class.green]="paid(o)" [class.amber]="!paid(o)">{{
            o.payment.status | paymentLabel: o.paymentMethod
          }}</span>
        </h2>
        @if (o.payment.note) {
          <div class="callout danger"><app-icon name="alert" />“{{ o.payment.note }}”</div>
        }
        @if (o.payment.upi; as upi) {
          <app-upi-pay [orderId]="o.id" [upi]="upi" (paid)="order.set($event)" />
        } @else if (o.paymentMethod === 'Upi' && o.status === 'Placed') {
          <p class="muted small">
            You'll pay {{ o.total | rupees }} to {{ o.businessName }} by UPI once they accept.
          </p>
        } @else if (o.paymentMethod === 'Cod' && o.payment.status === 'Pending') {
          <p class="muted small">Keep {{ o.total | rupees }} ready when your food arrives.</p>
        } @else if (o.payment.utr) {
          <p class="muted small">UTR {{ o.payment.utr }}</p>
        }
      </section>

      <app-order-view [order]="o" [timeline]="false" />

      <div class="stack actions">
        <a class="button block chat" [href]="o.businessWhatsAppUrl" target="_blank" rel="noopener">
          <app-icon name="chat" /> Message {{ o.businessName }}
        </a>
        @if (o.status === 'Placed') {
          <button type="button" class="danger block" [disabled]="busy()" (click)="cancel()">
            Cancel order
          </button>
        }
        @if (!isOpen(o.status)) {
          <a class="button outline block" [routerLink]="['/customer/b', o.businessId]">
            Order again from {{ o.businessName }}
          </a>
        }
      </div>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    } @else if (error()) {
      <app-page-header title="Order" back="/customer/orders" />
      <p class="error" role="alert">{{ error() }}</p>
    } @else {
      <div class="skeleton" style="height: 200px"></div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    app-page-header {
      margin-bottom: 4px;
    }
    .headline {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .headline h2 {
      margin: 0;
      font-size: 1.1875rem;
    }
    .headline p {
      margin: 2px 0 0;
      color: var(--th-muted);
      font-size: 0.875rem;
    }
    .badge {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--th-primary-soft);
      color: var(--th-primary);
    }
    .tone-green .badge {
      background: var(--th-green-soft);
      color: var(--th-green);
    }
    .tone-grey .badge {
      background: var(--th-surface-2);
      color: var(--th-muted);
    }
    app-order-tracker {
      display: block;
      margin-top: 20px;
    }
    .payment .card-title .pill {
      margin-left: auto;
    }
    .payment.attention {
      border-color: var(--th-primary);
      box-shadow: 0 0 0 3px var(--th-primary-soft);
    }
    .payment .callout {
      margin-bottom: 12px;
    }
    .chat {
      color: #128c4a;
    }
  `,
})
export default class OrderDetail implements OnInit {
  private readonly api = inject(OrderApi);

  readonly orderId = input.required<string>();

  protected readonly order = signal<Order | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly isOpen = isOpen;
  protected readonly state = computed(() => {
    const order = this.order();
    return order ? orderState(order) : null!;
  });

  protected paid(order: Order): boolean {
    return isSettled(order.payment.status);
  }

  constructor() {
    inject(RealtimeService)
      .orderChanged.pipe(
        filter((e) => e.orderId === this.orderId()),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.load());
    pollWhileVisible(() => {
      const order = this.order();
      if (order && (isOpen(order.status) || order.payment.status === 'CustomerMarkedPaid')) {
        void this.load();
      }
    }, 60000);
  }

  ngOnInit(): Promise<void> {
    return this.load();
  }

  protected async cancel(): Promise<void> {
    if (!confirm('Cancel this order?')) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      this.order.set(await this.api.cancel(this.orderId()));
    } catch (error) {
      this.error.set(errorMessage(error));
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  private async load(): Promise<void> {
    try {
      this.order.set(await this.api.get(this.orderId()));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}

interface OrderState {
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
      return {
        icon: 'check',
        tone: 'green',
        title: 'Order accepted',
        text: `${o.businessName} will start cooking soon.`,
      };
    case 'Preparing':
      return {
        icon: 'kitchen',
        tone: 'primary',
        title: 'Your food is being cooked',
        text: `Freshly made by ${o.businessName}.`,
      };
    case 'OutForDelivery':
      return {
        icon: 'scooter',
        tone: 'primary',
        title: 'On the way',
        text: `Coming to Tower ${o.tower}, Flat ${o.flat}.`,
      };
    case 'Delivered':
      return { icon: 'check', tone: 'green', title: 'Delivered', text: 'Enjoy your meal!' };
    case 'Rejected':
      return {
        icon: 'close',
        tone: 'grey',
        title: 'Order not accepted',
        text: reason ?? `${o.businessName} could not take this order.`,
      };
    case 'Expired':
      return {
        icon: 'clock',
        tone: 'grey',
        title: 'Not accepted in time',
        text: 'The kitchen did not respond, so the order was cancelled.',
      };
    case 'CancelledByCustomer':
      return {
        icon: 'close',
        tone: 'grey',
        title: 'You cancelled this order',
        text: 'Nothing to pay.',
      };
    case 'CancelledByOwner':
      return {
        icon: 'close',
        tone: 'grey',
        title: 'Cancelled by the kitchen',
        text: reason ?? 'The kitchen cancelled this order.',
      };
  }
}
