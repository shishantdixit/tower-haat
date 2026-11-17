import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { InstallService } from './core/push/install.service';
import { PushService } from './core/push/push.service';
import { OwnerStore } from './owner/owner-store';
import { Icon } from './shared/icon';
import { playChime } from './core/realtime/chime';
import { RealtimeService } from './core/realtime/realtime.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (newOrder(); as orderId) {
      <a
        class="new-order"
        role="alert"
        [routerLink]="['/owner/orders', orderId]"
        (click)="newOrder.set(null)"
      >
        <span class="bell"><app-icon name="bell" [size]="20" /></span>
        <span><strong>New order!</strong><small>Tap to view and accept</small></span>
        <app-icon name="forward" [size]="20" />
      </a>
    }
    <main class="content" [class.with-nav]="showNav()">
      <router-outlet />
    </main>
    @if (showNav()) {
      <nav class="tabs" aria-label="Main">
        @if (auth.hasProfile()) {
          <a
            routerLink="/customer"
            routerLinkActive="active"
            [routerLinkActiveOptions]="{ exact: true }"
          >
            <app-icon name="home" [size]="22" />Home
          </a>
          <a routerLink="/customer/orders" routerLinkActive="active">
            <app-icon name="orders" [size]="22" />Orders
          </a>
          @if (owner.business()) {
            <a routerLink="/owner" routerLinkActive="active">
              <app-icon name="kitchen" [size]="22" />My kitchen
            </a>
          }
        }
        @if (auth.isPlatformAdmin()) {
          <a routerLink="/admin" routerLinkActive="active">
            <app-icon name="shield" [size]="22" />Admin
          </a>
        }
        <a routerLink="/account" routerLinkActive="active">
          <app-icon name="user" [size]="22" />Account
        </a>
      </nav>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    .new-order {
      position: fixed;
      top: calc(10px + env(safe-area-inset-top));
      right: 12px;
      left: 12px;
      z-index: 30;
      display: flex;
      align-items: center;
      gap: 12px;
      max-width: 536px;
      margin: 0 auto;
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--th-text);
      color: #fff;
      text-decoration: none;
      box-shadow: var(--th-shadow-lg);
      animation: drop 0.3s ease-out;
    }
    .new-order > span:nth-child(2) {
      display: flex;
      flex: 1;
      flex-direction: column;
    }
    .new-order small {
      opacity: 0.75;
    }
    .bell {
      display: flex;
      padding: 8px;
      border-radius: 50%;
      background: var(--th-primary);
      animation: ring 1s ease-in-out 3;
    }
    @keyframes drop {
      from {
        transform: translateY(-24px);
        opacity: 0;
      }
    }
    @keyframes ring {
      25% {
        transform: rotate(-12deg);
      }
      75% {
        transform: rotate(12deg);
      }
    }
    .content {
      flex: 1;
      width: 100%;
      max-width: 560px;
      margin: 0 auto;
      padding: var(--th-gap);
      padding-top: max(var(--th-gap), env(safe-area-inset-top));
    }
    .content.with-nav {
      padding-bottom: calc(var(--th-nav-height) + env(safe-area-inset-bottom) + 96px);
    }
    .tabs {
      position: fixed;
      right: 0;
      bottom: 0;
      left: 0;
      z-index: 10;
      display: flex;
      justify-content: center;
      border-top: 1px solid var(--th-border);
      background: rgb(255 255 255 / 0.97);
      backdrop-filter: blur(10px);
      padding-bottom: env(safe-area-inset-bottom);
    }
    .tabs a {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      max-width: 120px;
      height: var(--th-nav-height);
      color: var(--th-faint);
      font-size: 0.6875rem;
      font-weight: 650;
      text-decoration: none;
      white-space: nowrap;
    }
    .tabs a.active {
      color: var(--th-primary);
      font-weight: 800;
    }
  `,
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly owner = inject(OwnerStore);
  private readonly push = inject(PushService);

  protected readonly showNav = computed(
    () => this.auth.hasProfile() || this.auth.isPlatformAdmin(),
  );

  /** The latest new order for an owner, shown as a banner with a chime (B-05). */
  protected readonly newOrder = signal<string | null>(null);
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(InstallService);
    inject(RealtimeService)
      .orderChanged.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event.isNewOrder) {
          playChime();
          this.newOrder.set(event.orderId);
          clearTimeout(this.bannerTimer);
          this.bannerTimer = setTimeout(() => this.newOrder.set(null), 60_000);
        }
      });

    // A browser that was already subscribed now belongs to whoever signed in.
    effect(() => {
      if (this.auth.signedIn()) {
        untracked(() => void this.push.resync());
      }
    });

    // Residents who run a kitchen get its tab; the store follows whoever is signed in.
    effect(() => {
      const userId = this.auth.user()?.id;
      const resident = this.auth.hasProfile();
      untracked(() => {
        this.owner.reset();
        if (userId && resident) {
          this.owner.load().catch(() => undefined);
        }
      });
    });
  }
}
