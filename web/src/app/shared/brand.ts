import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The TowerHaat mark (a bowl with steam under a roof line) and wordmark. */
@Component({
  selector: 'app-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      class="mark"
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 40 40"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="var(--th-primary)" />
      <path d="M9 21h22a11 11 0 0 1-22 0z" fill="#fff" />
      <path d="M7 21h26" stroke="#fff" stroke-width="2.4" stroke-linecap="round" />
      <path
        d="M16 16c-1.4-1.6 1.4-2.6 0-4.4M20.5 16c-1.4-1.6 1.4-2.6 0-4.4M25 16c-1.4-1.6 1.4-2.6 0-4.4"
        stroke="#fff"
        stroke-width="2"
        stroke-linecap="round"
        fill="none"
        opacity="0.9"
      />
    </svg>
    @if (wordmark()) {
      <span class="word">Tower<span>Haat</span></span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    .mark {
      flex-shrink: 0;
    }
    .word {
      font-size: 1.375rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      color: inherit;
    }
    .word span {
      color: var(--th-primary);
    }
  `,
})
export class Brand {
  readonly size = input(36);
  readonly wordmark = input(true);
}
