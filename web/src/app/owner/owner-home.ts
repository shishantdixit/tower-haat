import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OwnerApi } from '../core/api/business.api';
import { errorMessage } from '../core/api/errors';
import { NotifyCard } from '../shared/notify-card';
import { OwnerStore } from './owner-store';
import { OwnerOrderTab } from '../core/api/models';
import { OwnerOrderApi } from '../core/api/order.api';
import { Icon } from '../shared/icon';
import { KitchenArt } from '../shared/kitchen-art';

/** "My business": start selling, or see status, switch open/closed and manage the business. */
@Component({
  selector: 'app-owner-home',
  imports: [RouterLink, NotifyCard, Icon, KitchenArt],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (!loading()) {
      @if (store.business(); as b) {
        <header class="kitchen">
          <span class="thumb">
            @if (b.photos.length) {
              <img [src]="b.photos[0].url" alt="" />
            } @else {
              <app-kitchen-art [name]="b.name" [iconSize]="48" />
            }
          </span>
          <span class="who">
            <small class="eyebrow">My kitchen</small>
            <h1>{{ b.name }}</h1>
            <small class="muted">{{ b.categoryName }}</small>
          </span>
          <a
            class="icon-button"
            [routerLink]="['/customer/b', b.id]"
            aria-label="See my page as customers do"
          >
            <app-icon name="store" />
          </a>
        </header>

        @switch (b.status) {
          @case ('Pending') {
            <div class="callout amber">
              <app-icon name="clock" />
              <div>
                <strong>Waiting for approval</strong>
                <p>
                  The TowerHaat team will review your kitchen soon. Meanwhile, add photos{{
                    b.orderingEnabled ? ' and your menu' : ''
                  }}.
                </p>
              </div>
            </div>
          }
          @case ('Rejected') {
            <div class="callout danger">
              <app-icon name="alert" />
              <div>
                <strong>Changes needed</strong>
                <p>{{ b.statusNote }}</p>
                <a routerLink="profile">Edit and send again</a>
              </div>
            </div>
          }
          @case ('Deactivated') {
            <div class="callout danger">
              <app-icon name="alert" />
              <div>
                <strong>Your kitchen is switched off</strong>
                <p>{{ b.statusNote }} Please contact the TowerHaat team.</p>
              </div>
            </div>
          }
          @case ('Active') {
            <label class="card open-switch" [class.on]="b.settings.isOpen">
              <span class="state">
                <strong>{{ b.settings.isOpen ? 'Taking orders' : 'Closed for orders' }}</strong>
                <small>
                  {{
                    b.settings.isOpen
                      ? b.isOpenNow
                        ? 'Neighbours can order from you now.'
                        : 'Outside your hours right now.'
                      : 'Customers see you as closed.'
                  }}
                </small>
              </span>
              <input
                type="checkbox"
                class="switch"
                [checked]="b.settings.isOpen"
                [disabled]="busy()"
                (change)="toggleOpen($any($event.target).checked)"
              />
            </label>

            @if (b.orderingEnabled && counts(); as c) {
              <div class="stats">
                <a routerLink="orders" class="stat" [class.alert]="c.New > 0">
                  <strong>{{ c.New }}</strong
                  ><small>New</small>
                </a>
                <a routerLink="orders" class="stat">
                  <strong>{{ c.Preparing }}</strong
                  ><small>Cooking</small>
                </a>
                <a routerLink="orders" class="stat">
                  <strong>{{ c.OutForDelivery }}</strong
                  ><small>Delivering</small>
                </a>
              </div>
            }
            <app-notify-card what="new order alerts" />
          }
        }

        @if (b.status !== 'Deactivated') {
          <div class="tiles">
            @if (b.orderingEnabled && b.status === 'Active') {
              <a routerLink="orders" class="tile"
                ><app-icon name="orders" [size]="24" />Orders<small>Accept and update</small></a
              >
              <a routerLink="prep" class="tile"
                ><app-icon name="package" [size]="24" />Prep list<small
                  >What to cook today</small
                ></a
              >
            }
            @if (b.orderingEnabled) {
              <a routerLink="menu" class="tile"
                ><app-icon name="list" [size]="24" />Menu<small>Dishes and prices</small></a
              >
            }
            <a routerLink="photos" class="tile"
              ><app-icon name="image" [size]="24" />Photos<small
                >{{ b.photos.length }} added</small
              ></a
            >
            <a routerLink="settings" class="tile"
              ><app-icon name="clock" [size]="24" />Hours and charges<small
                >When you deliver</small
              ></a
            >
            <a routerLink="profile" class="tile"
              ><app-icon name="edit" [size]="24" />Kitchen details<small>Name, UPI ID</small></a
            >
          </div>
        }
      } @else {
        <section class="start">
          <span class="art"><app-icon name="kitchen" [size]="40" /></span>
          <h1>Start your home kitchen</h1>
          <p class="muted">
            Cook, bake or make snacks at home? Neighbours in your society can see your menu and
            order straight to their flat.
          </p>
          <ul>
            <li>
              <app-icon name="check" [size]="18" /> Free to list, approved by the TowerHaat team
            </li>
            <li><app-icon name="check" [size]="18" /> Customers pay you directly by UPI or cash</li>
            <li>
              <app-icon name="check" [size]="18" /> Order alerts on your phone, you choose your
              hours
            </li>
          </ul>
          <a class="button primary large block" routerLink="register">Start selling</a>
        </section>
      }
    } @else {
      <div class="skeleton" style="height: 220px"></div>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .kitchen {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .thumb {
      width: 60px;
      height: 60px;
      overflow: hidden;
      border-radius: 16px;
      flex-shrink: 0;
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .thumb ::ng-deep .initial {
      font-size: 1.75rem;
    }
    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .who h1 {
      margin: 0;
      font-size: 1.375rem;
    }
    .eyebrow {
      margin: 0;
    }
    .open-switch {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      cursor: pointer;
    }
    .open-switch.on {
      border-color: var(--th-green);
      background: var(--th-green-soft);
    }
    .state {
      display: flex;
      flex-direction: column;
    }
    .state strong {
      font-size: 1.0625rem;
    }
    .state small {
      color: var(--th-muted);
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
    .stat {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 12px 8px;
      border: 1px solid var(--th-border);
      border-radius: var(--th-radius);
      background: var(--th-surface);
      color: var(--th-text);
      text-decoration: none;
    }
    .stat strong {
      font-size: 1.5rem;
      line-height: 1.2;
    }
    .stat small {
      color: var(--th-muted);
      font-weight: 650;
    }
    .stat.alert {
      border-color: var(--th-danger);
      background: var(--th-danger-soft);
      color: var(--th-danger);
    }
    .tiles {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .tile {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 16px;
      border: 1px solid var(--th-border);
      border-radius: var(--th-radius);
      background: var(--th-surface);
      color: var(--th-text);
      font-weight: 750;
      text-decoration: none;
      box-shadow: var(--th-shadow-sm);
    }
    .tile app-icon {
      color: var(--th-primary);
    }
    .tile small {
      color: var(--th-muted);
      font-size: 0.75rem;
      font-weight: 550;
    }
    .start {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-top: 12px;
    }
    .start .art {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 80px;
      height: 80px;
      margin-bottom: 8px;
      border-radius: 24px;
      background: var(--th-primary-soft);
      color: var(--th-primary);
    }
    .start ul {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 8px 0 20px;
      padding: 0;
      list-style: none;
      font-weight: 600;
    }
    .start li {
      display: flex;
      gap: 10px;
    }
    .start li app-icon {
      color: var(--th-green);
    }
  `,
})
export default class OwnerHome implements OnInit {
  protected readonly store = inject(OwnerStore);
  private readonly api = inject(OwnerApi);

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  private readonly orders = inject(OwnerOrderApi);
  protected readonly counts = signal<Record<OwnerOrderTab, number> | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      const business = await this.store.load(true);
      if (business?.status === 'Active' && business.orderingEnabled) {
        this.counts.set((await this.orders.list('New')).counts);
      }
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected async toggleOpen(isOpen: boolean): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.store.set(await this.api.setOpen(isOpen));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
