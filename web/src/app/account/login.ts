import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../core/api/errors';
import { AuthService } from '../core/auth/auth.service';
import { Brand } from '../shared/brand';
import { Icon } from '../shared/icon';

/** Phone number, then the 6-digit code (C-01). */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Brand, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero">
      <app-brand [size]="44" />
      <h1>Ghar ka khana,<br />aapki society mein</h1>
      <p>Order home-cooked meals, snacks and cakes from kitchens in your own society.</p>
      <ul class="perks">
        <li><app-icon name="kitchen" [size]="18" /> Neighbourhood home chefs</li>
        <li><app-icon name="scooter" [size]="18" /> Delivered to your flat</li>
        <li><app-icon name="qr" [size]="18" /> Pay by UPI or cash</li>
      </ul>
    </section>

    <section class="sheet">
      @if (step() === 'phone') {
        <form class="stack" [formGroup]="phoneForm" (ngSubmit)="sendCode()">
          <div>
            <h2>Sign in or sign up</h2>
            <p class="muted small">We'll send a 6-digit code to your mobile.</p>
          </div>
          <label class="phone">
            <span class="cc">+91</span>
            <input
              type="tel"
              inputmode="numeric"
              autocomplete="tel-national"
              placeholder="Mobile number"
              aria-label="Mobile number"
              [formControl]="phone"
            />
          </label>
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <button class="primary large block" type="submit" [disabled]="busy() || phone.invalid">
            Get code <app-icon name="arrow" [size]="18" />
          </button>
        </form>
      } @else {
        <form class="stack" [formGroup]="codeForm" (ngSubmit)="verify()">
          <div>
            <h2>Enter the code</h2>
            <p class="muted small">
              Sent to <strong>+91 {{ phone.value }}</strong> ·
              <button class="link" type="button" (click)="changeNumber()">Change</button>
            </p>
          </div>
          @if (developmentCode()) {
            <div class="callout amber">
              <app-icon name="info" />
              <span
                >SMS is not set up yet. Your code is <strong>{{ developmentCode() }}</strong></span
              >
            </div>
          }
          <input
            class="code"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            placeholder="••••••"
            aria-label="6-digit code"
            [formControl]="code"
          />
          @if (error()) {
            <p class="error" role="alert">{{ error() }}</p>
          }
          <button class="primary large block" type="submit" [disabled]="busy() || code.invalid">
            Verify and continue
          </button>
          <button
            class="link resend"
            type="button"
            [disabled]="busy() || resendIn() > 0"
            (click)="sendCode()"
          >
            {{ resendIn() > 0 ? 'Resend code in ' + resendIn() + 's' : 'Resend code' }}
          </button>
        </form>
      }

      <p class="legal">
        By continuing you agree to the <a routerLink="/terms">terms of use</a> and
        <a routerLink="/privacy">privacy notice</a>.
      </p>
    </section>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: calc(100dvh - 2 * var(--th-gap));
      margin: calc(-1 * max(var(--th-gap), env(safe-area-inset-top))) calc(-1 * var(--th-gap))
        calc(-1 * var(--th-gap));
    }
    .hero {
      padding: calc(28px + env(safe-area-inset-top)) 24px 56px;
      background:
        radial-gradient(circle at 85% 10%, rgb(255 255 255 / 0.18), transparent 40%),
        linear-gradient(160deg, #f0703f 0%, #e4572e 45%, #b8361a 100%);
      color: #fff;
    }
    .hero app-brand ::ng-deep rect {
      fill: rgb(255 255 255 / 0.18);
    }
    .hero app-brand ::ng-deep .word span {
      color: #ffd9c7;
    }
    h1 {
      margin: 28px 0 10px;
      font-size: 2rem;
      line-height: 1.15;
    }
    .hero p {
      max-width: 340px;
      margin: 0;
      opacity: 0.92;
    }
    .perks {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin: 22px 0 0;
      padding: 0;
      list-style: none;
      font-size: 0.9375rem;
      font-weight: 650;
    }
    .perks li {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .sheet {
      flex: 1;
      margin-top: -28px;
      padding: 28px 24px calc(24px + env(safe-area-inset-bottom));
      border-radius: 28px 28px 0 0;
      background: var(--th-surface);
    }
    h2 {
      margin: 0 0 4px;
      font-size: 1.25rem;
    }
    .sheet p {
      margin: 0;
    }
    .phone {
      display: flex;
      align-items: center;
      border: 1.5px solid var(--th-border);
      border-radius: 14px;
    }
    .phone:focus-within {
      border-color: var(--th-text);
    }
    .cc {
      padding: 0 4px 0 16px;
      font-weight: 700;
    }
    .phone input {
      border: 0;
      font-size: 1.125rem;
      font-weight: 600;
      letter-spacing: 0.02em;
    }
    .code {
      font-size: 1.75rem;
      font-weight: 800;
      letter-spacing: 0.5em;
      text-align: center;
    }
    .resend {
      align-self: center;
    }
    .legal {
      margin-top: 24px !important;
      color: var(--th-muted);
      font-size: 0.8125rem;
      text-align: center;
    }
  `,
})
export default class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly phone = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^[+\d\s-]{10,16}$/)],
  });
  protected readonly code = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
  });
  // Form groups make (ngSubmit) handle the submit instead of the browser reloading the page.
  protected readonly phoneForm = new FormGroup({ phone: this.phone });
  protected readonly codeForm = new FormGroup({ code: this.code });

  protected readonly step = signal<'phone' | 'code'>('phone');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resendIn = signal(0);
  protected readonly developmentCode = signal<string | null>(null);

  private timer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected async sendCode(): Promise<void> {
    await this.run(async () => {
      const sent = await this.auth.requestOtp(this.phone.value);
      this.developmentCode.set(sent.developmentCode);
      this.code.reset();
      this.step.set('code');
      this.startResendTimer(sent.resendAfterSeconds);
    });
  }

  protected async verify(): Promise<void> {
    await this.run(async () => {
      const user = await this.auth.verifyOtp(this.phone.value, this.code.value);
      const target = !user.profile && !user.isPlatformAdmin ? '/signup' : (this.returnUrl() ?? '/');
      await this.router.navigateByUrl(target);
    });
  }

  protected changeNumber(): void {
    this.step.set('phone');
    this.error.set(null);
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  private startResendTimer(seconds: number): void {
    clearInterval(this.timer);
    this.resendIn.set(seconds);
    this.timer = setInterval(() => {
      this.resendIn.update((s) => Math.max(0, s - 1));
      if (this.resendIn() === 0) {
        clearInterval(this.timer);
      }
    }, 1000);
  }
}
