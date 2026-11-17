import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { DirectoryApi } from '../core/api/business.api';
import { errorMessage } from '../core/api/errors';
import { BusinessPage, PaymentMethod } from '../core/api/models';
import { OrderApi } from '../core/api/order.api';
import { AuthService } from '../core/auth/auth.service';
import { CartService, MAX_QUANTITY } from '../core/cart/cart.service';
import { RupeesPipe, Time12Pipe } from '../shared/formatting';
import { VegMark } from '../shared/veg-mark';
import { Icon } from '../shared/icon';
import { PageHeader } from '../shared/page-header';

type When = 'now' | 'today' | 'tomorrow';

/** C-06: note, delivery time, payment method, delivery address prefilled. */
@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, RouterLink, RupeesPipe, Time12Pipe, VegMark, Icon, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cart.cart(); as c) {
      <app-page-header
        title="Checkout"
        [subtitle]="c.businessName"
        [back]="['/customer/b', c.businessId]"
      />

      <section class="card">
        <h2 class="card-title"><app-icon name="bag" /> Your items</h2>
        @for (line of c.lines; track line.itemId) {
          <div class="line">
            <app-veg-mark [isVeg]="line.isVeg" />
            <span class="name">
              {{ line.name }}
              <small class="muted">{{ line.price | rupees }}</small>
            </span>
            <div class="stepper">
              <button
                type="button"
                aria-label="Fewer"
                (click)="cart.setQuantity(line.itemId, line.quantity - 1)"
              >
                <app-icon name="minus" [size]="16" [stroke]="2.5" />
              </button>
              <span>{{ line.quantity }}</span>
              <button
                type="button"
                aria-label="More"
                [disabled]="line.quantity >= max"
                (click)="cart.setQuantity(line.itemId, line.quantity + 1)"
              >
                <app-icon name="plus" [size]="16" [stroke]="2.5" />
              </button>
            </div>
            <span class="amount">{{ line.price * line.quantity | rupees }}</span>
          </div>
        }
        <a class="more" [routerLink]="['/customer/b', c.businessId]">
          <app-icon name="plus" [size]="16" /> Add more items
        </a>
        @if (shortBy() > 0) {
          <div class="callout amber short">
            <app-icon name="info" />
            <span
              >Add <strong>{{ shortBy() | rupees }}</strong> more. {{ c.businessName }} takes orders
              from {{ business()!.minOrderValue | rupees }}.</span
            >
          </div>
        }
      </section>

      <form class="stack" [formGroup]="form" (ngSubmit)="place()">
        <section class="card">
          <h2 class="card-title"><app-icon name="note" /> Cooking instructions</h2>
          <textarea
            maxlength="300"
            rows="2"
            placeholder="Less spicy, no onion, ring the bell twice…"
            aria-label="Note for the kitchen"
            formControlName="note"
          ></textarea>
        </section>

        <section class="card">
          <h2 class="card-title"><app-icon name="pin" /> Delivery</h2>
          <p class="address">
            <strong>Tower {{ profile()?.tower }}, Flat {{ profile()?.flat }}</strong>
            <span class="muted small">{{ profile()?.societyName }}</span>
          </p>
          <div class="segmented" role="radiogroup" aria-label="When">
            <label [class.on]="when() === 'now'"
              ><input type="radio" value="now" formControlName="when" />ASAP</label
            >
            <label [class.on]="when() === 'today'"
              ><input type="radio" value="today" formControlName="when" />Later today</label
            >
            <label [class.on]="when() === 'tomorrow'"
              ><input type="radio" value="tomorrow" formControlName="when" />Tomorrow</label
            >
          </div>
          @if (when() !== 'now') {
            <label class="field time">
              <span
                >Time · kitchen hours {{ business()?.opensAt | time12 }} –
                {{ business()?.closesAt | time12 }}</span
              >
              <input type="time" formControlName="time" />
            </label>
          }
        </section>

        <section class="card">
          <h2 class="card-title"><app-icon name="cash" /> Payment</h2>
          <div class="options" role="radiogroup" aria-label="Payment">
            @if (business()?.acceptsUpi) {
              <label class="option" [class.on]="payment() === 'Upi'">
                <input type="radio" value="Upi" formControlName="payment" />
                <app-icon name="qr" [size]="24" />
                <span class="text"
                  >UPI<small
                    >Pay the kitchen directly with any UPI app once they accept</small
                  ></span
                >
                <span class="radio"></span>
              </label>
            }
            <label class="option" [class.on]="payment() === 'Cod'">
              <input type="radio" value="Cod" formControlName="payment" />
              <app-icon name="cash" [size]="24" />
              <span class="text">Cash on delivery<small>Pay when your food arrives</small></span>
              <span class="radio"></span>
            </label>
          </div>
        </section>

        <section class="card">
          <h2 class="card-title"><app-icon name="orders" /> Bill details</h2>
          <div class="bill">
            <span>Item total</span><span>{{ cart.subtotal() | rupees }}</span>
            <span>Delivery fee</span
            ><span>{{
              (business()?.deliveryCharge ?? 0) > 0 ? (business()!.deliveryCharge | rupees) : 'Free'
            }}</span>
            <span class="total">To pay</span><span class="total">{{ total() | rupees }}</span>
          </div>
        </section>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }

        <div class="action-bar">
          <button class="primary large block" type="submit" [disabled]="busy() || shortBy() > 0">
            <span>Place order</span><span class="sep"></span><span>{{ total() | rupees }}</span>
          </button>
        </div>
      </form>
    } @else {
      <app-page-header title="Checkout" back="/customer" />
      <div class="empty">
        <span class="art"><app-icon name="bag" [size]="32" /></span>
        <h2>Your cart is empty</h2>
        <p>Pick something tasty from a kitchen in your society.</p>
        <a class="button primary" routerLink="/customer">Browse kitchens</a>
      </div>
    }
  `,
  styles: `
    form {
      margin-top: 16px;
    }
    .line {
      display: grid;
      grid-template-columns: auto 1fr auto auto;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
    }
    .name {
      display: flex;
      flex-direction: column;
      font-weight: 650;
      line-height: 1.3;
    }
    .name small {
      font-weight: 500;
    }
    .amount {
      min-width: 56px;
      font-weight: 700;
      text-align: right;
    }
    .more {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
    }
    .short {
      margin-top: 12px;
    }
    .address {
      display: flex;
      flex-direction: column;
      margin-bottom: 14px;
    }
    .time {
      margin-top: 14px;
    }
    .sep {
      flex: 1;
    }
    .action-bar button {
      justify-content: space-between;
    }
  `,
})
export default class Checkout implements OnInit {
  protected readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly directory = inject(DirectoryApi);
  private readonly orders = inject(OrderApi);
  private readonly router = inject(Router);

  protected readonly max = MAX_QUANTITY;
  protected readonly profile = computed(() => this.auth.user()?.profile ?? null);
  protected readonly business = signal<BusinessPage | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    when: new FormControl<When>('now', { nonNullable: true }),
    time: new FormControl('', { nonNullable: true }),
    payment: new FormControl<PaymentMethod>('Cod', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
  });
  protected readonly when = toSignal(this.form.controls.when.valueChanges, {
    initialValue: 'now' as When,
  });
  protected readonly payment = toSignal(this.form.controls.payment.valueChanges, {
    initialValue: 'Cod' as PaymentMethod,
  });

  protected readonly total = computed(
    () => this.cart.subtotal() + (this.business()?.deliveryCharge ?? 0),
  );
  protected readonly shortBy = computed(() =>
    Math.max(0, (this.business()?.minOrderValue ?? 0) - this.cart.subtotal()),
  );

  async ngOnInit(): Promise<void> {
    const cart = this.cart.cart();
    if (!cart) {
      return;
    }
    try {
      this.business.set(await this.directory.get(cart.businessId));
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async place(): Promise<void> {
    const cart = this.cart.cart();
    if (!cart) {
      return;
    }
    const v = this.form.getRawValue();
    if (v.when !== 'now' && !v.time) {
      this.error.set('Choose a delivery time.');
      return;
    }

    this.busy.set(true);
    this.error.set(null);
    try {
      const order = await this.orders.place({
        businessId: cart.businessId,
        items: cart.lines.map((l) => ({ itemId: l.itemId, quantity: l.quantity })),
        note: v.note.trim() || null,
        preferredDay: v.when === 'now' ? null : v.when,
        preferredTime: v.when === 'now' ? null : v.time,
        paymentMethod: v.payment,
        idempotencyKey: cart.checkoutKey,
      });
      this.cart.clear();
      await this.router.navigate(['/customer/orders', order.id], { replaceUrl: true });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
