import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DirectoryApi } from '../core/api/business.api';
import { errorMessage } from '../core/api/errors';
import { BusinessCard, Directory } from '../core/api/models';
import { AuthService } from '../core/auth/auth.service';
import { CartBar } from '../shared/cart-bar';
import { RupeesPipe, time12 } from '../shared/formatting';
import { Icon } from '../shared/icon';
import { InstallCard } from '../shared/install-card';
import { KitchenArt } from '../shared/kitchen-art';

/** C-02: the society's kitchens, ones taking orders first, with search and a pure veg filter. */
@Component({
  selector: 'app-customer-home',
  imports: [NgTemplateOutlet, RouterLink, RupeesPipe, Icon, InstallCard, KitchenArt, CartBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="top">
      <a class="where" routerLink="/profile">
        <app-icon name="pin" [size]="22" />
        <span>
          <small>Delivering to</small>
          <strong
            >Tower {{ profile()?.tower }}, Flat {{ profile()?.flat }}
            <app-icon name="down" [size]="16"
          /></strong>
        </span>
      </a>
      <a class="avatar" routerLink="/account" aria-label="Account">{{ initial() }}</a>
    </header>

    <h1 class="hello">{{ greeting() }}, {{ firstName() }}</h1>
    <p class="muted lead">Fresh home food from kitchens in {{ profile()?.societyName }}</p>

    <label class="search">
      <app-icon name="search" />
      <input
        type="search"
        placeholder="Search kitchens or dishes"
        aria-label="Search kitchens or dishes"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
      />
      @if (query()) {
        <button type="button" class="clear" aria-label="Clear search" (click)="query.set('')">
          <app-icon name="close" [size]="18" />
        </button>
      }
    </label>

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (directory(); as d) {
      @if (d.businesses.length === 0) {
        <div class="empty">
          <span class="art"><app-icon name="kitchen" [size]="34" /></span>
          <h2>No kitchens here yet</h2>
          <p>Do you cook or bake at home? Be the first kitchen your neighbours order from.</p>
          <a class="button primary" routerLink="/owner">Start your kitchen</a>
        </div>
      } @else {
        <div class="chips" aria-label="Filters">
          <button
            type="button"
            class="chip veg"
            [class.on]="vegOnly()"
            (click)="vegOnly.set(!vegOnly())"
          >
            <app-icon name="leaf" [size]="16" /> Pure veg
          </button>
          <button type="button" class="chip" [class.on]="!category()" (click)="category.set(null)">
            All
          </button>
          @for (chip of d.categories; track chip.id) {
            <button
              type="button"
              class="chip"
              [class.on]="category() === chip.id"
              (click)="category.set(category() === chip.id ? null : chip.id)"
            >
              {{ chip.name }}
            </button>
          }
        </div>

        @if (orderNow().length) {
          <h2 class="section-title">
            Order now
            <small
              >{{ orderNow().length }} {{ orderNow().length === 1 ? 'kitchen' : 'kitchens' }}</small
            >
          </h2>
          <div class="list">
            @for (b of orderNow(); track b.id) {
              <ng-container *ngTemplateOutlet="kitchen; context: { $implicit: b }" />
            }
          </div>
        }

        <app-install-card />

        @if (later().length) {
          <h2 class="section-title">Opening later</h2>
          <div class="list">
            @for (b of later(); track b.id) {
              <ng-container *ngTemplateOutlet="kitchen; context: { $implicit: b }" />
            }
          </div>
        }

        @if (others().length) {
          <h2 class="section-title">More from your society</h2>
          <div class="menu-list">
            @for (b of others(); track b.id) {
              <a class="menu-row other" [routerLink]="['b', b.id]">
                <span class="thumb">
                  @if (b.coverPhotoUrl) {
                    <img [src]="b.coverPhotoUrl" alt="" loading="lazy" />
                  } @else {
                    <app-kitchen-art [name]="b.name" [iconSize]="48" />
                  }
                </span>
                <span class="text"
                  >{{ b.name }}<small>{{ b.categoryName }}</small></span
                >
                <app-icon name="forward" />
              </a>
            }
          </div>
        }

        @if (!orderNow().length && !later().length && !others().length) {
          <div class="empty">
            <span class="art"><app-icon name="search" [size]="30" /></span>
            <h2>Nothing matches</h2>
            <p>Try another dish or clear the filters.</p>
            <button type="button" class="outline" (click)="clearFilters()">Clear filters</button>
          </div>
        }
      }
    } @else if (!error()) {
      <div class="list" aria-busy="true">
        <div class="skeleton" style="height: 250px"></div>
        <div class="skeleton" style="height: 250px"></div>
      </div>
    }

    <app-cart-bar />

    <ng-template #kitchen let-b>
      <a class="kitchen" [class.closed]="!b.isAcceptingOrders" [routerLink]="['b', b.id]">
        <div class="media">
          @if (b.coverPhotoUrl) {
            <img [src]="b.coverPhotoUrl" alt="" loading="lazy" />
          } @else {
            <app-kitchen-art [name]="b.name" />
          }
          @if (b.isPureVeg) {
            <span class="pill green tag"><app-icon name="leaf" [size]="13" /> Pure veg</span>
          }
          @if (!b.isAcceptingOrders) {
            <span class="state">{{ closedText(b) }}</span>
          }
        </div>
        <div class="body">
          <h3>{{ b.name }}</h3>
          <p class="dishes ellipsis">
            {{ b.dishes.length ? b.dishes.slice(0, 4).join(' · ') : b.categoryName }}
          </p>
          <p class="meta">
            <span
              ><app-icon name="clock" [size]="14" />
              {{ b.opensAt === b.closesAt ? 'Open all day' : hours(b) }}</span
            >
            <span>{{
              b.deliveryCharge > 0 ? (b.deliveryCharge | rupees) + ' delivery' : 'Free delivery'
            }}</span>
            @if (b.minOrderValue > 0) {
              <span>Min {{ b.minOrderValue | rupees }}</span>
            }
          </p>
        </div>
      </a>
    </ng-template>
  `,
  styles: `
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin: 0 0 20px;
    }
    .where {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
      color: var(--th-text);
      text-decoration: none;
    }
    .where > app-icon {
      color: var(--th-primary);
    }
    .where span {
      display: flex;
      flex-direction: column;
      min-width: 0;
      line-height: 1.25;
    }
    .where small {
      color: var(--th-muted);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .where strong {
      display: flex;
      align-items: center;
      gap: 2px;
      font-size: 1rem;
    }
    .avatar {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--th-primary-soft);
      color: var(--th-primary);
      font-weight: 800;
      text-decoration: none;
      flex-shrink: 0;
    }
    .hello {
      font-size: 1.625rem;
    }
    .lead {
      margin-bottom: 16px;
    }
    .search {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
      padding: 0 8px 0 14px;
      border: 1.5px solid var(--th-border);
      border-radius: 14px;
      background: var(--th-surface);
      color: var(--th-muted);
      box-shadow: var(--th-shadow-sm);
    }
    .search:focus-within {
      border-color: var(--th-text);
    }
    .search input {
      min-height: 50px;
      padding: 0;
      border: 0;
      background: none;
    }
    .search input::-webkit-search-cancel-button {
      display: none;
    }
    .clear {
      width: 36px;
      min-height: 36px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      color: var(--th-muted);
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    app-install-card {
      display: block;
      margin-top: 18px;
    }
    .kitchen {
      display: block;
      overflow: hidden;
      border-radius: var(--th-radius-lg);
      background: var(--th-surface);
      color: inherit;
      text-decoration: none;
      box-shadow: var(--th-shadow);
    }
    .media {
      position: relative;
      aspect-ratio: 16 / 8;
      background: var(--th-border);
    }
    .media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .tag {
      position: absolute;
      top: 12px;
      left: 12px;
      box-shadow: var(--th-shadow-sm);
      background: #fff;
    }
    .state {
      position: absolute;
      inset: auto 0 0;
      padding: 8px 14px;
      background: rgb(28 27 31 / 0.72);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
    }
    .closed .media > img,
    .closed .media > app-kitchen-art {
      filter: grayscale(0.85);
      opacity: 0.8;
    }
    .body {
      padding: 12px 16px 14px;
    }
    .body h3 {
      font-size: 1.125rem;
      font-weight: 800;
    }
    .dishes {
      margin: 2px 0 8px;
      color: var(--th-muted);
      font-size: 0.875rem;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 12px;
      margin: 0;
      color: var(--th-text);
      font-size: 0.8125rem;
      font-weight: 650;
    }
    .meta span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .meta span + span::before {
      margin-right: 8px;
      color: var(--th-faint);
      content: '•';
    }
    .other .thumb {
      width: 48px;
      height: 48px;
      overflow: hidden;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .other img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export default class CustomerHome implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(DirectoryApi);

  protected readonly profile = computed(() => this.auth.user()?.profile ?? null);
  protected readonly firstName = computed(() => this.auth.user()?.name?.split(' ')[0] ?? '');
  protected readonly initial = computed(() => this.firstName().charAt(0).toUpperCase() || '·');
  protected readonly greeting = computed(() => greeting(indiaHour()));

  protected readonly directory = signal<Directory | null>(null);
  protected readonly category = signal<string | null>(null);
  protected readonly vegOnly = signal(false);
  protected readonly query = signal('');
  protected readonly error = signal<string | null>(null);

  private readonly matching = computed(() => {
    const category = this.category();
    const vegOnly = this.vegOnly();
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (this.directory()?.businesses ?? []).filter(
      (b) =>
        (!category || b.categoryId === category) &&
        (!vegOnly || b.isPureVeg) &&
        words.every((w) => searchText(b).includes(w)),
    );
  });
  protected readonly orderNow = computed(() =>
    this.matching().filter((b) => b.orderingEnabled && b.isAcceptingOrders),
  );
  protected readonly later = computed(() =>
    this.matching().filter((b) => b.orderingEnabled && !b.isAcceptingOrders),
  );
  protected readonly others = computed(() => this.matching().filter((b) => !b.orderingEnabled));

  async ngOnInit(): Promise<void> {
    try {
      this.directory.set(await this.api.list());
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected hours(b: BusinessCard): string {
    return b.isOpenNow
      ? `Till ${time12(b.closesAt)}`
      : `${time12(b.opensAt)} – ${time12(b.closesAt)}`;
  }

  protected closedText(b: BusinessCard): string {
    return b.isOpenNow ? 'Not taking more orders today' : `Closed · opens ${time12(b.opensAt)}`;
  }

  protected clearFilters(): void {
    this.query.set('');
    this.category.set(null);
    this.vegOnly.set(false);
  }
}

function searchText(b: BusinessCard): string {
  return [b.name, b.categoryName, b.description ?? '', ...b.dishes].join(' ').toLowerCase();
}

function indiaHour(): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: 'Asia/Kolkata',
    }).format(new Date()),
  );
}

export function greeting(hour: number): string {
  return hour < 5
    ? 'Good evening'
    : hour < 12
      ? 'Good morning'
      : hour < 17
        ? 'Good afternoon'
        : 'Good evening';
}
