import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Order } from '../core/api/models';
import { RupeesPipe } from './formatting';
import { OrderStatusPipe } from './order-status';
import { VegMark } from './veg-mark';
import { Icon } from './icon';

/** Items, totals, delivery details and timeline of an order, shared by customer and owner screens (C-07). */
@Component({
  selector: 'app-order-view',
  imports: [DatePipe, RupeesPipe, OrderStatusPipe, VegMark, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let o = order();
    <section class="card">
      <h2 class="card-title"><app-icon name="orders" /> Order summary</h2>
      @for (line of o.items; track $index) {
        <div class="line">
          <app-veg-mark [isVeg]="line.isVeg" />
          <span
            ><strong>{{ line.quantity }} ×</strong> {{ line.name }}
            <small class="muted">{{ line.price | rupees }} each</small></span
          >
          <span class="amount">{{ line.lineTotal | rupees }}</span>
        </div>
      }
      <div class="bill">
        <span>Item total</span><span>{{ o.subtotal | rupees }}</span> <span>Delivery fee</span
        ><span>{{ o.deliveryCharge > 0 ? (o.deliveryCharge | rupees) : 'Free' }}</span>
        <span class="total">Total</span><span class="total">{{ o.total | rupees }}</span>
      </div>
    </section>

    <section class="card details">
      <div class="detail">
        <app-icon name="pin" />
        <span
          ><small>Deliver to</small>{{ view() === 'owner' ? o.customerName + ', ' : '' }}Tower
          {{ o.tower }}, Flat {{ o.flat }}</span
        >
      </div>
      <div class="detail">
        <app-icon name="clock" />
        <span
          ><small>When</small
          >{{
            o.preferredTime
              ? (o.preferredTime | date: 'EEE d MMM, h:mm a' : '+0530')
              : 'As soon as possible'
          }}</span
        >
      </div>
      <div class="detail">
        <app-icon name="calendar" />
        <span><small>Placed</small>{{ o.placedAt | date: 'EEE d MMM, h:mm a' : '+0530' }}</span>
      </div>
      @if (o.note) {
        <div class="detail">
          <app-icon name="note" />
          <span><small>Note</small>“{{ o.note }}”</span>
        </div>
      }
    </section>

    @if (timeline()) {
      <section class="card">
        <h2 class="card-title"><app-icon name="clock" /> Timeline</h2>
        <ol class="timeline">
          @for (step of o.history; track $index) {
            <li>
              <strong>{{ step.status | orderStatus: view() }}</strong>
              <span class="muted"> · {{ step.at | date: 'h:mm a' : '+0530' }}</span>
              @if (step.reason) {
                <div class="reason">{{ step.reason }}</div>
              }
            </li>
          }
        </ol>
      </section>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .line {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 10px;
      padding: 6px 0;
    }
    .line small {
      display: block;
      font-size: 0.75rem;
    }
    .amount {
      font-weight: 700;
    }
    .bill {
      margin-top: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--th-border);
    }
    .details {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .detail {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      font-weight: 600;
    }
    .detail app-icon {
      margin-top: 2px;
      color: var(--th-muted);
    }
    .detail small {
      display: block;
      color: var(--th-muted);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .timeline {
      margin: 0;
      padding-left: 20px;
    }
    .timeline li {
      margin-bottom: 8px;
    }
    .reason {
      color: var(--th-danger);
      font-size: 0.875rem;
    }
  `,
})
export class OrderView {
  readonly order = input.required<Order>();
  readonly view = input<'customer' | 'owner'>('customer');
  /** The owner sees every step with reasons; customers follow the tracker instead. */
  readonly timeline = input(true);
}
