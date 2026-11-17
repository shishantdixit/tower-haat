import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RealtimeService } from '../core/realtime/realtime.service';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../core/api/errors';
import { OwnerOrderTab, OwnerOrders } from '../core/api/models';
import { OwnerOrderApi } from '../core/api/order.api';
import { RupeesPipe } from '../shared/formatting';
import { OrderStatusPipe, minutesLeft } from '../shared/order-status';
import { PaymentLabelPipe } from '../shared/payment-status';
import { pollWhileVisible } from '../shared/poll';
import { Icon } from '../shared/icon';
import { PageHeader } from '../shared/page-header';

const TABS: { tab: OwnerOrderTab; label: string }[] = [
  { tab: 'New', label: 'New' },
  { tab: 'Preparing', label: 'Preparing' },
  { tab: 'OutForDelivery', label: 'Delivering' },
  { tab: 'Done', label: 'Done' },
];

/** B-05: orders by status, updated live; a slow refresh covers dropped connections. */
@Component({
  selector: 'app-owner-orders',
  imports: [RouterLink, DatePipe, RupeesPipe, OrderStatusPipe, PaymentLabelPipe, Icon, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Orders" back="/owner" backLabel="My kitchen">
      <a class="button small" routerLink="/owner/prep"
        ><app-icon name="package" [size]="16" /> Prep list</a
      >
    </app-page-header>

    <div class="chips tabs" role="tablist">
      @for (t of tabs; track t.tab) {
        <button
          type="button"
          role="tab"
          class="chip"
          [class.on]="tab() === t.tab"
          (click)="show(t.tab)"
        >
          {{ t.label }}
          @if (data()?.counts?.[t.tab]; as count) {
            <span class="count" [class.alert]="t.tab === 'New'">{{ count }}</span>
          }
        </button>
      }
    </div>

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (data(); as d) {
      @if (d.orders.length === 0) {
        <div class="empty">
          <span class="art"><app-icon name="orders" [size]="30" /></span>
          <p>
            {{
              tab() === 'New'
                ? 'No new orders right now. They appear here with a chime as they come in.'
                : 'Nothing here.'
            }}
          </p>
        </div>
      }
      <div class="list">
        @for (o of d.orders; track o.id) {
          <a class="card order" [class.new]="o.status === 'Placed'" [routerLink]="o.id">
            <div class="spread">
              <strong>#{{ o.orderNo }} · {{ o.customerName }}</strong>
              <strong>{{ o.total | rupees }}</strong>
            </div>
            <span class="muted small"
              >Tower {{ o.tower }}, Flat {{ o.flat }} ·
              {{ o.placedAt | date: 'h:mm a' : '+0530' }}</span
            >
            <p class="items">{{ o.itemsText }}</p>
            <div class="row tags">
              <span class="pill">{{
                o.paymentStatus | paymentLabel: o.paymentMethod : 'owner'
              }}</span>
              @if (o.preferredTime) {
                <span class="pill primary"
                  ><app-icon name="clock" [size]="12" /> For
                  {{ o.preferredTime | date: 'EEE h:mm a' : '+0530' }}</span
                >
              }
              @if (o.status === 'Placed') {
                <span class="pill danger">Accept within {{ minutesLeft(o.expiresAt) }} min</span>
              } @else if (tab() === 'Done') {
                <span class="pill" [class.green]="o.status === 'Delivered'">{{
                  o.status | orderStatus: 'owner'
                }}</span>
              }
            </div>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .tabs {
      margin-bottom: 16px;
    }
    .count {
      min-width: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: rgb(0 0 0 / 0.08);
      font-size: 0.75rem;
      text-align: center;
    }
    .count.alert {
      background: var(--th-danger);
      color: #fff;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .order {
      display: flex;
      flex-direction: column;
      gap: 2px;
      color: inherit;
      text-decoration: none;
    }
    .order.new {
      border-color: var(--th-green);
      box-shadow: 0 0 0 3px var(--th-green-soft);
    }
    .items {
      margin: 8px 0;
      font-size: 0.9375rem;
    }
  `,
})
export default class Orders implements OnInit {
  private readonly api = inject(OwnerOrderApi);

  protected readonly tabs = TABS;
  protected readonly tab = signal<OwnerOrderTab>('New');
  protected readonly data = signal<OwnerOrders | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly minutesLeft = minutesLeft;

  constructor() {
    inject(RealtimeService)
      .orderChanged.pipe(takeUntilDestroyed())
      .subscribe(() => void this.load());
    pollWhileVisible(() => this.load(), 60000);
  }

  ngOnInit(): Promise<void> {
    return this.load();
  }

  protected show(tab: OwnerOrderTab): Promise<void> {
    this.tab.set(tab);
    this.data.set(null);
    return this.load();
  }

  private async load(): Promise<void> {
    try {
      this.data.set(await this.api.list(this.tab()));
      this.error.set(null);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
