import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DirectoryApi } from '../core/api/business.api';
import { errorMessage } from '../core/api/errors';
import { BusinessPage as Page, MenuItem } from '../core/api/models';
import { CartService, MAX_QUANTITY } from '../core/cart/cart.service';
import { RupeesPipe, Time12Pipe } from '../shared/formatting';
import { VegMark } from '../shared/veg-mark';
import { CartBar } from '../shared/cart-bar';
import { Icon } from '../shared/icon';
import { KitchenArt } from '../shared/kitchen-art';
import { PageHeader } from '../shared/page-header';

/** C-03 business page, C-04 menu with sold-out state, C-05 adding to the cart. */
@Component({
  selector: 'app-business-page',
  imports: [RouterLink, RupeesPipe, Time12Pipe, VegMark, Icon, KitchenArt, CartBar, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (page(); as p) {
      <div class="hero">
        @if (p.photoUrls.length) {
          <div class="photos">
            @for (url of p.photoUrls; track url) {
              <img [src]="url" alt="" />
            }
          </div>
          @if (p.photoUrls.length > 1) {
            <span class="pill dark count"
              ><app-icon name="image" [size]="13" /> {{ p.photoUrls.length }}</span
            >
          }
        } @else {
          <app-kitchen-art [name]="p.name" [iconSize]="180" />
        }
        <a class="icon-button back" routerLink="/customer" aria-label="All kitchens">
          <app-icon name="back" [size]="22" />
        </a>
        <a
          class="icon-button chat"
          [href]="p.whatsAppUrl"
          target="_blank"
          rel="noopener"
          aria-label="Chat on WhatsApp"
        >
          <app-icon name="chat" />
        </a>
      </div>

      <section class="card info">
        @if (p.isOwnerPreview) {
          <div class="callout amber preview">
            <app-icon name="info" />
            <span>Preview: customers see this page once your kitchen is approved.</span>
          </div>
        }
        <h1>{{ p.name }}</h1>
        <p class="muted small">
          {{ p.categoryName }}
          @if (pureVeg()) {
            · <span class="veg"><app-icon name="leaf" [size]="13" /> Pure veg</span>
          }
        </p>
        <p class="status" [class.open]="p.isOpenNow">
          <span class="dot"></span>
          @if (p.opensAt === p.closesAt) {
            {{ p.isOpenNow ? 'Open all day' : 'Closed today' }}
          } @else if (p.isOpenNow) {
            Open now · till {{ p.closesAt | time12 }}
          } @else {
            Closed · opens {{ p.opensAt | time12 }}
          }
        </p>
        @if (p.orderingEnabled) {
          <div class="facts">
            <div>
              <small>Delivery</small>
              <strong>{{ p.deliveryCharge > 0 ? (p.deliveryCharge | rupees) : 'Free' }}</strong>
            </div>
            <div>
              <small>Min order</small>
              <strong>{{ p.minOrderValue > 0 ? (p.minOrderValue | rupees) : 'None' }}</strong>
            </div>
            <div>
              <small>Last order</small>
              <strong>{{
                p.acceptOrdersUntil ? (p.acceptOrdersUntil | time12) : 'Till close'
              }}</strong>
            </div>
          </div>
        }
        @if (p.description) {
          <p class="description">{{ p.description }}</p>
        }
        @if (p.fssaiNumber) {
          <p class="fssai">
            <app-icon name="shield" [size]="15" /> FSSAI licence {{ p.fssaiNumber }}
          </p>
        }
      </section>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (p.orderingEnabled) {
        @if (!p.isAcceptingOrders && p.items.length && !p.isOwnerPreview) {
          <div class="callout amber">
            <app-icon name="clock" />
            <div>
              <strong>{{
                p.isOpenNow ? 'Not taking more orders today' : 'Closed right now'
              }}</strong>
              <p>
                {{
                  p.isOpenNow
                    ? 'Have a look at the menu and order next time.'
                    : 'Orders open at ' +
                      (p.opensAt | time12) +
                      '. You can look at the menu meanwhile.'
                }}
              </p>
            </div>
          </div>
        }

        <div class="menu-head">
          <h2>
            Menu <small class="muted">{{ p.items.length }} items</small>
          </h2>
          @if (mixed()) {
            <label class="veg-toggle">
              <input
                type="checkbox"
                class="switch"
                [checked]="vegOnly()"
                (change)="vegOnly.set(!vegOnly())"
              />
              Veg only
            </label>
          }
        </div>

        @if (p.items.length === 0) {
          <div class="empty">
            <span class="art"><app-icon name="list" [size]="30" /></span>
            <p>The menu is being prepared. Check back soon.</p>
          </div>
        }

        <div class="items">
          @for (item of visibleItems(); track item.id) {
            <article class="item" [class.soldout]="item.isSoldOut" [attr.data-item]="item.name">
              <div class="text">
                <app-veg-mark [isVeg]="item.isVeg" />
                <h3>{{ item.name }}</h3>
                <strong class="price">{{ item.price | rupees }}</strong>
                @if (item.description) {
                  <p class="clamp-2">{{ item.description }}</p>
                }
                @if (item.isSoldOut) {
                  <span class="pill danger">Sold out today</span>
                } @else if (item.remainingToday !== null && item.remainingToday <= 5) {
                  <span class="pill amber"
                    ><app-icon name="fire" [size]="12" /> Only {{ item.remainingToday }} left
                    today</span
                  >
                }
              </div>
              <div class="side" [class.bare]="!item.photoUrl">
                @if (item.photoUrl) {
                  <img [src]="item.photoUrl" alt="" loading="lazy" />
                }
                @if (p.isAcceptingOrders && !item.isSoldOut && !p.isOwnerPreview) {
                  @let qty = quantity(item.id);
                  @if (qty === 0) {
                    <button type="button" class="add" (click)="add(p, item)">ADD</button>
                  } @else {
                    <div class="stepper" role="group" [attr.aria-label]="item.name + ' quantity'">
                      <button
                        type="button"
                        aria-label="Fewer"
                        (click)="cart.setQuantity(item.id, qty - 1)"
                      >
                        <app-icon name="minus" [size]="16" [stroke]="2.5" />
                      </button>
                      <span>{{ qty }}</span>
                      <button
                        type="button"
                        aria-label="More"
                        [disabled]="qty >= limit(item)"
                        (click)="cart.setQuantity(item.id, qty + 1)"
                      >
                        <app-icon name="plus" [size]="16" [stroke]="2.5" />
                      </button>
                    </div>
                  }
                }
              </div>
            </article>
          }
        </div>
      }

      <a class="button block ask" [href]="p.whatsAppUrl" target="_blank" rel="noopener">
        <app-icon name="chat" />
        {{ p.orderingEnabled ? 'Questions? Chat with the kitchen' : 'Enquire on WhatsApp' }}
      </a>

      <app-cart-bar [kitchenId]="p.id" />
    } @else if (error()) {
      <app-page-header title="Kitchen" back="/customer" />
      <p class="error" role="alert">{{ error() }}</p>
    } @else {
      <div class="skeleton hero-skeleton"></div>
      <div class="skeleton" style="height: 180px; margin-top: 16px"></div>
    }
  `,
  styles: `
    .hero,
    .hero-skeleton {
      position: relative;
      height: 260px;
      margin: calc(-1 * max(var(--th-gap), env(safe-area-inset-top))) calc(-1 * var(--th-gap)) 0;
      background: var(--th-border);
      border-radius: 0;
    }
    .photos {
      display: flex;
      height: 100%;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      scrollbar-width: none;
    }
    .photos img {
      width: 100%;
      height: 100%;
      flex-shrink: 0;
      object-fit: cover;
      scroll-snap-align: start;
    }
    .back,
    .chat {
      position: absolute;
      top: calc(12px + env(safe-area-inset-top));
    }
    .back {
      left: 12px;
    }
    .chat {
      right: 12px;
      color: #128c4a;
    }
    .count {
      position: absolute;
      right: 12px;
      bottom: 44px;
    }
    .info {
      position: relative;
      margin-top: -32px;
      padding: 18px;
      border-radius: var(--th-radius-lg);
      box-shadow: var(--th-shadow);
    }
    .info h1 {
      font-size: 1.5rem;
    }
    .info > p.muted {
      margin-bottom: 8px;
    }
    .veg {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      color: var(--th-green);
      font-weight: 700;
    }
    .status {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 14px;
      color: var(--th-danger);
      font-size: 0.875rem;
      font-weight: 700;
    }
    .status.open {
      color: var(--th-green);
    }
    .facts {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      margin-bottom: 14px;
      padding: 12px 0;
      border-block: 1px solid var(--th-border);
      text-align: center;
    }
    .facts div {
      display: flex;
      flex-direction: column;
    }
    .facts div + div {
      border-left: 1px solid var(--th-border);
    }
    .facts small {
      color: var(--th-muted);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .facts strong {
      font-size: 0.9375rem;
    }
    .description {
      color: var(--th-muted);
      font-size: 0.9375rem;
      white-space: pre-line;
    }
    .fssai {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--th-faint);
      font-size: 0.75rem;
      font-weight: 600;
    }
    .preview {
      margin-bottom: 12px;
    }
    .info + .callout,
    .info + .error {
      margin-top: 16px;
    }
    .menu-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 28px 0 4px;
    }
    .menu-head h2 {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 800;
    }
    .menu-head small {
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .veg-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--th-green);
      font-size: 0.875rem;
      font-weight: 700;
    }
    .veg-toggle .switch {
      width: 40px;
      height: 24px;
    }
    .veg-toggle .switch::after {
      width: 18px;
      height: 18px;
    }
    .veg-toggle .switch:checked::after {
      transform: translateX(16px);
    }
    .item {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 20px 0;
      border-bottom: 1px solid var(--th-border);
    }
    .text {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      min-width: 0;
    }
    .text h3 {
      font-size: 1.0625rem;
      line-height: 1.3;
    }
    .price {
      font-size: 0.9375rem;
    }
    .text p {
      margin: 2px 0 0;
      color: var(--th-muted);
      font-size: 0.875rem;
      line-height: 1.4;
    }
    .text .pill {
      margin-top: 6px;
    }
    .side {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 128px;
      flex-shrink: 0;
    }
    .side img {
      width: 128px;
      height: 116px;
      border-radius: 14px;
      object-fit: cover;
    }
    .side:not(.bare) .add,
    .side:not(.bare) .stepper {
      margin-top: -20px;
    }
    .side.bare {
      justify-content: center;
    }
    .add {
      min-width: 104px;
      min-height: 38px;
      padding: 6px 16px;
      border-radius: 10px;
      color: var(--th-green);
      font-weight: 800;
      letter-spacing: 0.02em;
      box-shadow: var(--th-shadow);
    }
    .side .stepper {
      min-width: 104px;
      height: 38px;
      justify-content: space-between;
      border: 0;
      background: var(--th-green);
      color: #fff;
      box-shadow: var(--th-shadow);
    }
    .soldout .side img,
    .soldout h3,
    .soldout .price {
      opacity: 0.5;
    }
    .soldout .side img {
      filter: grayscale(1);
    }
    .ask {
      margin-top: 24px;
      color: #128c4a;
    }
  `,
})
export default class BusinessPage implements OnInit {
  private readonly api = inject(DirectoryApi);
  protected readonly cart = inject(CartService);

  readonly businessId = input.required<string>();

  protected readonly page = signal<Page | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly vegOnly = signal(false);
  private readonly items = computed(() => this.page()?.items ?? []);
  protected readonly pureVeg = computed(
    () => this.items().length > 0 && this.items().every((i) => i.isVeg === true),
  );
  protected readonly mixed = computed(
    () => this.items().some((i) => i.isVeg === true) && this.items().some((i) => i.isVeg !== true),
  );
  protected readonly visibleItems = computed(() =>
    this.vegOnly() ? this.items().filter((i) => i.isVeg === true) : this.items(),
  );

  protected quantity(itemId: string): number {
    return this.cart.quantity(itemId);
  }

  protected limit(item: MenuItem): number {
    return Math.min(MAX_QUANTITY, item.remainingToday ?? MAX_QUANTITY);
  }

  protected add(page: Page, item: MenuItem): void {
    if (
      this.cart.belongsToAnother(page.id) &&
      !confirm(
        `Your cart has items from ${this.cart.cart()?.businessName}. Clear it and add this instead?`,
      )
    ) {
      return;
    }
    this.cart.add(
      { id: page.id, name: page.name },
      { itemId: item.id, name: item.name, price: item.price, isVeg: item.isVeg },
    );
  }

  async ngOnInit(): Promise<void> {
    try {
      this.page.set(await this.api.get(this.businessId()));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }
}
