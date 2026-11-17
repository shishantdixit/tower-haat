import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { RealtimeService } from '../core/realtime/realtime.service';
import { errorMessage } from '../core/api/errors';
import { Order, PaymentAction } from '../core/api/models';
import { OwnerOrderApi } from '../core/api/order.api';
import { OrderStatusPipe, isOpen, minutesLeft, nextStepLabel } from '../shared/order-status';
import { OrderView } from '../shared/order-view';
import { PaymentLabelPipe, isSettled } from '../shared/payment-status';
import { pollWhileVisible } from '../shared/poll';
import { Icon } from '../shared/icon';
import { PageHeader } from '../shared/page-header';

/** B-06: accept or reject with a reason, move through the steps, cancel with a reason. B-08: payment. */
@Component({
  selector: 'app-owner-order',
  imports: [OrderStatusPipe, OrderView, PaymentLabelPipe, Icon, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (order(); as o) {
      <app-page-header
        [title]="'Order #' + o.orderNo"
        [subtitle]="(o.status | orderStatus: 'owner') + ' · ₹' + o.total"
        back="/owner/orders"
        backLabel="Orders"
      />
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (isOpen(o.status)) {
        <section class="card next" [class.urgent]="o.status === 'Placed'">
          @if (o.status === 'Placed') {
            <p class="expires">
              <app-icon name="clock" [size]="18" /> Accept within {{ minutesLeft(o.expiresAt) }} min
              or it is cancelled automatically
            </p>
            <button
              type="button"
              class="green large block"
              [disabled]="busy()"
              (click)="act('accept')"
            >
              <app-icon name="check" /> Accept order
            </button>
          } @else if (next(o)) {
            <button
              type="button"
              class="primary large block"
              [disabled]="busy()"
              (click)="act('advance')"
            >
              {{ next(o) }} <app-icon name="arrow" [size]="18" />
            </button>
          }
        </section>
      }

      <section class="card customer">
        <span class="avatar">{{ o.customerName.charAt(0) }}</span>
        <span class="who">
          <strong>{{ o.customerName }}</strong>
          <small class="muted">Tower {{ o.tower }}, Flat {{ o.flat }}</small>
        </span>
        <a class="icon-button" [href]="'tel:' + o.customerPhone" aria-label="Call">
          <app-icon name="phone" />
        </a>
        <a
          class="icon-button wa"
          [href]="'https://wa.me/' + o.customerPhone.replace('+', '')"
          target="_blank"
          rel="noopener"
          aria-label="WhatsApp"
        >
          <app-icon name="chat" />
        </a>
      </section>

      @let payment = o.payment;
      <section class="card stack-sm payment">
        <h2 class="card-title">
          <app-icon [name]="o.paymentMethod === 'Upi' ? 'qr' : 'cash'" />
          {{ o.paymentMethod === 'Upi' ? 'UPI' : 'Cash on delivery' }}
          <span class="pill" [class.green]="settled(o)" [class.amber]="!settled(o)">{{
            payment.status | paymentLabel: o.paymentMethod : 'owner'
          }}</span>
        </h2>
        @if (payment.utr) {
          <p class="muted small">UTR {{ payment.utr }}</p>
        }
        @if (canConfirmUpi(o)) {
          <button type="button" class="green" [disabled]="busy()" (click)="pay('Confirm')">
            <app-icon name="check" [size]="18" /> UPI received
          </button>
        }
        @if (o.paymentMethod === 'Upi' && payment.status === 'CustomerMarkedPaid') {
          <textarea
            #disputeNote
            rows="2"
            maxlength="300"
            placeholder="Note for the customer (optional)"
          ></textarea>
          <button
            type="button"
            class="danger"
            [disabled]="busy()"
            (click)="pay('Dispute', disputeNote.value)"
          >
            Not received
          </button>
        }
        @if (
          o.paymentMethod === 'Cod' &&
          payment.status === 'Pending' &&
          (o.status === 'OutForDelivery' || o.status === 'Delivered')
        ) {
          <button type="button" class="green" [disabled]="busy()" (click)="pay('Collect')">
            <app-icon name="cash" [size]="18" /> Cash collected
          </button>
        }
        @if (canRefund(o)) {
          <button type="button" class="link" [disabled]="busy()" (click)="pay('Refund')">
            I refunded this payment
          </button>
        }
      </section>

      <app-order-view [order]="o" view="owner" />

      @if (isOpen(o.status)) {
        <details class="card problem">
          <summary>
            {{ o.status === 'Placed' ? "Can't take this order?" : 'Need to cancel?' }}
          </summary>
          <div class="stack-sm">
            <textarea
              #reason
              rows="2"
              maxlength="300"
              placeholder="Reason for the customer"
            ></textarea>
            @if (o.status === 'Placed') {
              <button
                type="button"
                class="danger"
                [disabled]="busy()"
                (click)="act('reject', reason.value)"
              >
                Reject order
              </button>
            } @else {
              <button
                type="button"
                class="danger"
                [disabled]="busy()"
                (click)="act('cancel', reason.value)"
              >
                Cancel order
              </button>
            }
          </div>
        </details>
      }
    } @else if (error()) {
      <app-page-header title="Order" back="/owner/orders" />
      <p class="error" role="alert">{{ error() }}</p>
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
    .next.urgent {
      border-color: var(--th-green);
      box-shadow: 0 0 0 3px var(--th-green-soft);
    }
    .expires {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--th-danger);
      font-size: 0.875rem;
      font-weight: 700;
    }
    .customer {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .avatar {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--th-primary-soft);
      color: var(--th-primary);
      font-weight: 800;
      flex-shrink: 0;
    }
    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .customer .icon-button {
      border: 1px solid var(--th-border);
      box-shadow: none;
    }
    .wa {
      color: #128c4a;
    }
    .payment .card-title {
      margin-bottom: 4px;
    }
    .payment .pill {
      margin-left: auto;
    }
    .problem summary {
      color: var(--th-danger);
      font-weight: 700;
      cursor: pointer;
    }
    .problem[open] summary {
      margin-bottom: 12px;
    }
  `,
})
export default class OwnerOrder implements OnInit {
  private readonly api = inject(OwnerOrderApi);

  readonly orderId = input.required<string>();

  protected readonly order = signal<Order | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly isOpen = isOpen;
  protected readonly minutesLeft = minutesLeft;

  constructor() {
    // A new order can be cancelled by the customer or expire while the owner looks at it.
    inject(RealtimeService)
      .orderChanged.pipe(
        filter((e) => e.orderId === this.orderId()),
        takeUntilDestroyed(),
      )
      .subscribe(() => void this.load());
    pollWhileVisible(() => {
      const order = this.order();
      return (
        order &&
        (order.status === 'Placed' ||
          (order.paymentMethod === 'Upi' &&
            order.payment.status === 'Pending' &&
            isOpen(order.status))) &&
        this.load()
      );
    }, 60000);
  }

  ngOnInit(): Promise<void> {
    return this.load();
  }

  protected settled(order: Order): boolean {
    return isSettled(order.payment.status);
  }

  protected canConfirmUpi(order: Order): boolean {
    return (
      order.paymentMethod === 'Upi' &&
      ['Pending', 'CustomerMarkedPaid', 'Disputed'].includes(order.payment.status) &&
      !['Placed', 'Rejected', 'Expired', 'CancelledByCustomer'].includes(order.status)
    );
  }

  protected canRefund(order: Order): boolean {
    return (
      isSettled(order.payment.status) ||
      order.payment.status === 'CustomerMarkedPaid' ||
      order.payment.status === 'Disputed'
    );
  }

  protected async pay(action: PaymentAction, note = ''): Promise<void> {
    if (action === 'Refund' && !confirm('Mark this payment as refunded to the customer?')) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      this.order.set(await this.api.payment(this.orderId(), action, note.trim() || null));
    } catch (error) {
      this.error.set(errorMessage(error));
      await this.load();
    } finally {
      this.busy.set(false);
    }
  }

  protected next(order: Order): string | null {
    return nextStepLabel(order.status);
  }

  protected async act(
    action: 'accept' | 'advance' | 'reject' | 'cancel',
    reason = '',
  ): Promise<void> {
    if ((action === 'reject' || action === 'cancel') && !reason.trim()) {
      this.error.set('Write a reason for the customer first.');
      return;
    }
    const id = this.orderId();
    this.busy.set(true);
    this.error.set(null);
    try {
      this.order.set(
        action === 'accept'
          ? await this.api.accept(id)
          : action === 'advance'
            ? await this.api.advance(id)
            : action === 'reject'
              ? await this.api.reject(id, reason.trim())
              : await this.api.cancel(id, reason.trim()),
      );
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
