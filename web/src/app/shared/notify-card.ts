import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { errorMessage } from '../core/api/errors';
import { PushService } from '../core/push/push.service';
import { Icon } from './icon';

/**
 * Asks for push permission where it matters (new orders for owners, order updates for customers),
 * or explains "Add to Home Screen" on iPhone, where push only works in the installed app.
 */
@Component({
  selector: 'app-notify-card',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (push.needsInstall) {
      <div class="callout">
        <app-icon name="bell" />
        <div>
          <strong>Get {{ what() }} on your iPhone</strong>
          <ol>
            <li>Tap Share <span aria-hidden="true">⎙</span> in Safari</li>
            <li>Choose <strong>Add to Home Screen</strong></li>
            <li>Open TowerHaat from the home screen and turn on notifications</li>
          </ol>
        </div>
      </div>
    } @else if (show()) {
      <div class="callout">
        <app-icon name="bell" />
        <div class="grow">
          <strong>Turn on notifications</strong>
          <p>Get {{ what() }} even when TowerHaat is closed.</p>
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
        </div>
        <button type="button" class="primary small" [disabled]="busy()" (click)="enable()">
          Turn on
        </button>
      </div>
    } @else if (push.supported && push.permission() === 'denied') {
      <p class="blocked">
        <app-icon name="bell" [size]="16" />
        <span
          >Notifications are blocked. Allow them in your browser's site settings to get
          {{ what() }}.</span
        >
      </p>
    }
  `,
  styles: `
    .callout {
      align-items: center;
    }
    .grow {
      flex: 1;
    }
    ol {
      margin: 6px 0 0;
      padding-left: 18px;
      font-size: 0.875rem;
    }
    .blocked {
      display: flex;
      gap: 8px;
      margin: 0;
      color: var(--th-muted);
      font-size: 0.8125rem;
    }
    .blocked app-icon {
      flex-shrink: 0;
      margin-top: 2px;
    }
  `,
})
export class NotifyCard {
  protected readonly push = inject(PushService);

  /** What the person will be told about, e.g. "new order alerts". */
  readonly what = input('updates');

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly show = computed(
    () => this.push.supported && !this.push.subscribed() && this.push.permission() !== 'denied',
  );

  protected async enable(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.push.enable();
    } catch (error) {
      // Browser errors ("Registration failed …") mean nothing to people; API errors carry a readable detail.
      if (this.push.permission() !== 'denied') {
        this.error.set(
          error instanceof Error
            ? 'Notifications could not be turned on in this browser. Try Chrome, or add TowerHaat to your home screen.'
            : errorMessage(error),
        );
      }
    } finally {
      this.busy.set(false);
    }
  }
}
