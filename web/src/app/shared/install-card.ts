import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { InstallService } from '../core/push/install.service';
import { isIos, isStandalone } from '../core/push/platform';
import { Icon } from './icon';

const DISMISSED_KEY = 'th.install-dismissed';

/** Suggests installing TowerHaat on the home screen: one tap on Android, steps on iPhone. */
@Component({
  selector: 'app-install-card',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="callout green">
        <app-icon name="phone" />
        <div class="grow">
          <strong>Add TowerHaat to your home screen</strong>
          @if (ios) {
            <p>
              In Safari, tap Share <span aria-hidden="true">⎙</span> then
              <strong>Add to Home Screen</strong>.
            </p>
          } @else {
            <p>Opens like an app, and order updates reach you.</p>
          }
          <div class="row actions">
            @if (!ios) {
              <button type="button" class="green small" (click)="install.install()">Install</button>
            }
            <button type="button" class="link small" (click)="dismiss()">Not now</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .grow {
      flex: 1;
    }
    .actions {
      margin-top: 10px;
      gap: 16px;
    }
    .link {
      color: var(--th-muted);
    }
  `,
})
export class InstallCard {
  protected readonly install = inject(InstallService);
  protected readonly ios = isIos();
  private readonly dismissed = signal(readDismissed());

  protected readonly visible = computed(
    () => !this.dismissed() && !isStandalone() && (this.ios || this.install.canInstall()),
  );

  protected dismiss(): void {
    this.dismissed.set(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Without storage it just shows again next time.
    }
  }
}

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}
