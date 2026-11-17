import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { PushService } from '../core/push/push.service';
import { OwnerStore } from '../owner/owner-store';
import { Icon } from '../shared/icon';
import { InstallCard } from '../shared/install-card';
import { NotifyCard } from '../shared/notify-card';

/** Who is signed in, where orders go, and everything that is not ordering: profile, kitchen, sign out. */
@Component({
  selector: 'app-account',
  imports: [RouterLink, Icon, InstallCard, NotifyCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="title">Account</h1>

    <section class="card me">
      <span class="avatar">{{ initial() }}</span>
      <div class="who">
        <strong>{{ auth.user()?.name || 'Welcome' }}</strong>
        <span class="muted small">{{ phone() }}</span>
        @if (auth.user()?.profile; as p) {
          <span class="address small">
            <app-icon name="pin" [size]="14" />
            Tower {{ p.tower }}, Flat {{ p.flat }} · {{ p.societyName }}
          </span>
        }
      </div>
    </section>

    <app-notify-card what="order updates" />
    <app-install-card />

    <div class="menu-list">
      @if (auth.hasProfile()) {
        <a class="menu-row" routerLink="/profile">
          <app-icon name="edit" />
          <span class="text">Edit profile<small>Name, tower and flat</small></span>
          <app-icon name="forward" />
        </a>
        <a class="menu-row" routerLink="/customer/orders">
          <app-icon name="orders" />
          <span class="text">Your orders<small>Track, pay and see past orders</small></span>
          <app-icon name="forward" />
        </a>
        <a class="menu-row" routerLink="/owner">
          <app-icon name="kitchen" />
          @if (owner.business(); as b) {
            <span class="text">{{ b.name }}<small>Manage your kitchen</small></span>
          } @else {
            <span class="text">Start your home kitchen<small>Sell to your neighbours</small></span>
          }
          <app-icon name="forward" />
        </a>
      }
      @if (auth.isPlatformAdmin()) {
        <a class="menu-row" routerLink="/admin">
          <app-icon name="shield" />
          <span class="text">Admin<small>Societies, approvals, backups</small></span>
          <app-icon name="forward" />
        </a>
      }
    </div>

    <div class="menu-list">
      <a class="menu-row" routerLink="/terms">
        <app-icon name="file" />
        <span class="text">Terms of use</span>
        <app-icon name="forward" />
      </a>
      <a class="menu-row" routerLink="/privacy">
        <app-icon name="shield" />
        <span class="text">Privacy notice</span>
        <app-icon name="forward" />
      </a>
      <button type="button" class="menu-row danger" (click)="logout()">
        <app-icon name="logout" />
        <span class="text">Sign out</span>
      </button>
    </div>

    <p class="faint tiny footer">TowerHaat · Home food from your society</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .title {
      margin: 4px 0 0;
    }
    .me {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .avatar {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: var(--th-primary-soft);
      color: var(--th-primary);
      font-size: 1.5rem;
      font-weight: 800;
      flex-shrink: 0;
    }
    .who {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .who strong {
      font-size: 1.125rem;
    }
    .address {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 2px;
      color: var(--th-muted);
    }
    .footer {
      margin: 8px 0 0;
      text-align: center;
    }
  `,
})
export default class Account {
  protected readonly auth = inject(AuthService);
  protected readonly owner = inject(OwnerStore);
  private readonly push = inject(PushService);
  private readonly router = inject(Router);

  protected readonly initial = computed(
    () => (this.auth.user()?.name ?? '').trim().charAt(0).toUpperCase() || '·',
  );
  protected readonly phone = computed(() => {
    const phone = this.auth.user()?.phone ?? '';
    const digits = phone.replace(/^\+91/, '');
    return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : phone;
  });

  protected async logout(): Promise<void> {
    await this.push.forgetDevice();
    await this.auth.logout();
    await this.router.navigate(['/login']);
  }
}
