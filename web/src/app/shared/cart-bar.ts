import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from '../core/cart/cart.service';
import { RupeesPipe } from './formatting';
import { Icon } from './icon';

/** Floats above the navigation while the cart has items: count, amount and a way to checkout. */
@Component({
  selector: 'app-cart-bar',
  imports: [RouterLink, RupeesPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (cart.count() > 0) {
      <a class="bar" routerLink="/customer/checkout">
        <span class="summary">
          <strong
            >{{ cart.count() }} item{{ cart.count() === 1 ? '' : 's' }} ·
            {{ cart.subtotal() | rupees }}</strong
          >
          <small>{{
            showKitchen() ? 'From ' + cart.cart()?.businessName : 'Delivery to your flat'
          }}</small>
        </span>
        <span class="go">View cart <app-icon name="bag" [size]="18" /></span>
      </a>
    }
  `,
  styles: `
    :host {
      position: fixed;
      right: 0;
      bottom: calc(var(--th-nav-height) + env(safe-area-inset-bottom) + 10px);
      left: 0;
      z-index: 20;
      display: block;
      max-width: 560px;
      margin: 0 auto;
      padding: 0 12px;
      pointer-events: none;
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--th-green);
      color: #fff;
      text-decoration: none;
      box-shadow: var(--th-shadow-lg);
      pointer-events: auto;
      animation: rise 0.25s ease-out;
    }
    .summary {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    small {
      overflow: hidden;
      font-size: 0.75rem;
      opacity: 0.85;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .go {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 800;
      white-space: nowrap;
    }
    @keyframes rise {
      from {
        transform: translateY(16px);
        opacity: 0;
      }
    }
  `,
})
export class CartBar {
  protected readonly cart = inject(CartService);

  /** On a kitchen's own page its name is already on screen. */
  readonly kitchenId = input<string | null>(null);
  protected readonly showKitchen = computed(
    () => this.cart.cart()?.businessId !== this.kitchenId(),
  );
}
