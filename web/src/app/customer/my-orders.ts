import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RealtimeService } from '../core/realtime/realtime.service';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../core/api/errors';
import { OrderSummary } from '../core/api/models';
import { OrderApi } from '../core/api/order.api';
import { RupeesPipe } from '../shared/formatting';
import { OrderStatusPipe, isOpen } from '../shared/order-status';
import { Icon } from '../shared/icon';
import { KitchenArt } from '../shared/kitchen-art';

/** The customer's recent orders, open ones on top. Reorder arrives with order history in M7. */
@Component({
  selector: 'app-my-orders',
  imports: [NgTemplateOutlet, RouterLink, DatePipe, RupeesPipe, OrderStatusPipe, Icon, KitchenArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="title">Your orders</h1>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    @if (orders(); as list) {
      @if (list.length === 0) {
        <div class="empty">
          <span class="art"><app-icon name="orders" [size]="32" /></span>
          <h2>No orders yet</h2>
          <p>Your neighbours are cooking. Find something you'll love.</p>
          <a class="button primary" routerLink="/customer">Browse kitchens</a>
        </div>
      }
      @if (active().length) {
        <h2 class="section-title">Active</h2>
        <div class="list">
          @for (o of active(); track o.id) {
            <ng-container *ngTemplateOutlet="card; context: { $implicit: o }" />
          }
        </div>
      }
      @if (past().length) {
        <h2 class="section-title">Past orders</h2>
        <div class="list">
          @for (o of past(); track o.id) {
            <ng-container *ngTemplateOutlet="card; context: { $implicit: o }" />
          }
        </div>
      }
    } @else if (!error()) {
      <div class="list">
        <div class="skeleton" style="height: 120px"></div>
        <div class="skeleton" style="height: 120px"></div>
      </div>
    }

    <ng-template #card let-o>
      <a class="card order" [class.open]="isOpen(o.status)" [routerLink]="o.id">
        <div class="head">
          <span class="thumb"><app-kitchen-art [name]="o.businessName" [iconSize]="40" /></span>
          <span class="who">
            <strong>{{ o.businessName }}</strong>
            <small class="muted"
              >#{{ o.orderNo }} · {{ o.placedAt | date: 'd MMM, h:mm a' : '+0530' }}</small
            >
          </span>
          <span
            class="pill"
            [class.primary]="isOpen(o.status)"
            [class.green]="o.status === 'Delivered'"
          >
            {{ o.status | orderStatus }}
          </span>
        </div>
        <p class="items">{{ o.itemsText }}</p>
        <div class="foot">
          <strong>{{ o.total | rupees }}</strong>
          @if (needsPayment(o)) {
            <span class="pay"><app-icon name="qr" [size]="16" /> Pay by UPI</span>
          } @else {
            <span class="muted small">{{ o.paymentMethod === 'Upi' ? 'UPI' : 'Cash' }}</span>
          }
          <app-icon name="forward" [size]="18" />
        </div>
      </a>
    </ng-template>
  `,
  styles: `
    .title {
      margin: 4px 0 8px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .order {
      display: block;
      color: inherit;
      text-decoration: none;
    }
    .order.open {
      border-color: var(--th-primary);
      box-shadow: 0 0 0 3px var(--th-primary-soft);
    }
    .head {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .thumb {
      width: 44px;
      height: 44px;
      overflow: hidden;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .thumb app-kitchen-art ::ng-deep .initial {
      font-size: 1.25rem;
    }
    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      line-height: 1.3;
    }
    .who small {
      font-size: 0.75rem;
    }
    .items {
      margin: 12px 0;
      color: var(--th-muted);
      font-size: 0.875rem;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--th-border);
    }
    .foot strong {
      flex: 1;
    }
    .foot > app-icon {
      color: var(--th-faint);
    }
    .pay {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--th-primary);
      font-size: 0.875rem;
      font-weight: 800;
    }
  `,
})
export default class MyOrders implements OnInit {
  private readonly api = inject(OrderApi);

  protected readonly orders = signal<OrderSummary[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly isOpen = isOpen;
  protected readonly active = computed(() => (this.orders() ?? []).filter((o) => isOpen(o.status)));
  protected readonly past = computed(() => (this.orders() ?? []).filter((o) => !isOpen(o.status)));

  protected needsPayment(o: OrderSummary): boolean {
    return (
      o.paymentMethod === 'Upi' &&
      (o.paymentStatus === 'Pending' || o.paymentStatus === 'Disputed') &&
      o.status !== 'Placed' &&
      (isOpen(o.status) || o.status === 'Delivered')
    );
  }

  constructor() {
    inject(RealtimeService)
      .orderChanged.pipe(takeUntilDestroyed())
      .subscribe(() => void this.ngOnInit());
  }

  async ngOnInit(): Promise<void> {
    try {
      this.orders.set(await this.api.list());
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
