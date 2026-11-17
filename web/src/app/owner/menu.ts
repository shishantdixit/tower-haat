import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OwnerApi } from '../core/api/business.api';
import { errorMessage } from '../core/api/errors';
import { OwnerItem } from '../core/api/models';
import { RupeesPipe } from '../shared/formatting';
import { VegMark } from '../shared/veg-mark';
import { Icon } from '../shared/icon';
import { KitchenArt } from '../shared/kitchen-art';
import { PageHeader } from '../shared/page-header';

/** B-03: the owner's menu, with a one-tap "available today" switch per item. */
@Component({
  selector: 'app-menu',
  imports: [RouterLink, RupeesPipe, VegMark, Icon, KitchenArt, PageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header title="Menu" back="/owner" backLabel="My kitchen">
      <a class="button primary small" routerLink="new"
        ><app-icon name="plus" [size]="16" /> Add dish</a
      >
    </app-page-header>

    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }

    @if (items(); as list) {
      @if (list.length === 0) {
        <div class="empty">
          <span class="art"><app-icon name="list" [size]="30" /></span>
          <h2>Add your first dish</h2>
          <p>A clear name, price and photo help neighbours decide quickly.</p>
          <a class="button primary" routerLink="new">Add dish</a>
        </div>
      } @else {
        <p class="muted small hint">Switch a dish off when it is not available today.</p>
      }
      <div class="list">
        @for (item of list; track item.id) {
          <div class="card item" [class.off]="item.isHidden || !item.isAvailableToday">
            <a class="photo" [routerLink]="item.id">
              @if (item.photoUrl) {
                <img [src]="item.photoUrl" alt="" loading="lazy" />
              } @else {
                <app-kitchen-art [name]="item.name" [iconSize]="40" />
              }
            </a>
            <a class="text" [routerLink]="item.id">
              <span class="name">
                <app-veg-mark [isVeg]="item.isVeg" />
                <strong class="ellipsis">{{ item.name }}</strong>
              </span>
              <span class="small"
                ><strong>{{ item.price | rupees }}</strong>
                @if (item.dailyLimit !== null) {
                  <span class="muted">
                    · {{ item.soldToday }}/{{ item.dailyLimit }} sold today</span
                  >
                }
              </span>
              @if (item.isHidden) {
                <span class="pill">Hidden from menu</span>
              } @else if (item.isSoldOut) {
                <span class="pill danger">Sold out</span>
              }
            </a>
            <input
              type="checkbox"
              class="switch"
              [attr.aria-label]="item.name + ' available today'"
              [checked]="item.isAvailableToday"
              [disabled]="busy() === item.id"
              (change)="setAvailable(item, $any($event.target).checked)"
            />
          </div>
        }
      </div>
    }
  `,
  styles: `
    .hint {
      margin-top: -8px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px 10px 10px;
    }
    .item.off .photo,
    .item.off .text {
      opacity: 0.5;
    }
    .photo {
      width: 64px;
      height: 64px;
      overflow: hidden;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .photo ::ng-deep .initial {
      font-size: 1.5rem;
    }
    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      min-width: 0;
      color: inherit;
      text-decoration: none;
    }
    .name {
      display: flex;
      align-items: center;
      gap: 6px;
      max-width: 100%;
    }
  `,
})
export default class Menu implements OnInit {
  private readonly api = inject(OwnerApi);

  protected readonly items = signal<OwnerItem[] | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      this.items.set(await this.api.items());
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected async setAvailable(item: OwnerItem, available: boolean): Promise<void> {
    this.busy.set(item.id);
    this.error.set(null);
    try {
      const updated = await this.api.setAvailable(item.id, available);
      this.items.update((list) => list?.map((i) => (i.id === updated.id ? updated : i)) ?? null);
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(null);
    }
  }
}
