import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from './icon';

/** A screen's title with an optional back link; actions go in the projected content on the right. */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (back(); as link) {
      <a class="icon-button back" [routerLink]="link" [attr.aria-label]="backLabel()">
        <app-icon name="back" [size]="22" />
      </a>
    }
    <div class="titles">
      <h1>{{ title() }}</h1>
      @if (subtitle()) {
        <p class="muted small">{{ subtitle() }}</p>
      }
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 4px 0 20px;
    }
    .titles {
      flex: 1;
      min-width: 0;
    }
    h1 {
      margin: 0;
      font-size: 1.375rem;
    }
    p {
      margin: 2px 0 0;
    }
    .back {
      flex-shrink: 0;
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly back = input<string | unknown[] | null>(null);
  readonly backLabel = input('Back');
}
