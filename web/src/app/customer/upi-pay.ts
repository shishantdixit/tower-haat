import {
  ChangeDetectionStrategy,
  Component,
  OnChanges,
  input,
  output,
  signal,
  inject,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { errorMessage } from '../core/api/errors';
import { Order, UpiPayment } from '../core/api/models';
import { OrderApi } from '../core/api/order.api';
import { RupeesPipe } from '../shared/formatting';
import { Icon } from '../shared/icon';

/**
 * C-08: pay the business directly by UPI. The app button opens any UPI app with everything filled
 * in; some apps refuse amounts for personal UPI IDs, so the QR code and the UPI ID to copy are
 * always there too. Then the customer taps "I've paid", optionally with the UTR.
 */
@Component({
  selector: 'app-upi-pay',
  imports: [ReactiveFormsModule, RupeesPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let u = upi();
    <div class="stack">
      <a class="button primary large block" [href]="u.link">
        Pay {{ u.amount | rupees }} with a UPI app
      </a>

      <div class="qr">
        @if (qr()) {
          <img [src]="qr()" width="176" height="176" alt="UPI QR code" />
        }
        <small class="muted">Or scan with any UPI app to pay {{ u.payeeName }}</small>
      </div>

      <div class="upi-id">
        <span class="muted small">UPI ID</span>
        <strong>{{ u.upiId }}</strong>
        <button type="button" class="small" (click)="copy(u.upiId)">
          <app-icon [name]="copied() ? 'check' : 'copy'" [size]="16" />
          {{ copied() ? 'Copied' : 'Copy' }}
        </button>
      </div>

      <form class="stack-sm paid" [formGroup]="form" (ngSubmit)="markPaid()">
        <strong>Paid already? Let the kitchen know</strong>
        <label class="field">
          <span>UTR / reference number (optional)</span>
          <input
            type="text"
            inputmode="numeric"
            maxlength="35"
            autocomplete="off"
            placeholder="12-digit number from your UPI app"
            formControlName="utr"
          />
        </label>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button type="submit" class="green block" [disabled]="busy()">
          <app-icon name="check" [size]="18" /> I've paid
        </button>
      </form>
    </div>
  `,
  styles: `
    .qr {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 14px;
      border: 1px dashed var(--th-border);
      border-radius: 14px;
      text-align: center;
    }
    .qr img {
      border-radius: 8px;
      background: #fff;
    }
    .upi-id {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 0 12px;
      word-break: break-all;
    }
    .upi-id button {
      grid-row: 1 / span 2;
      grid-column: 2;
    }
    .paid {
      padding-top: 16px;
      border-top: 1px solid var(--th-border);
    }
  `,
})
export class UpiPay implements OnChanges {
  private readonly api = inject(OrderApi);

  readonly orderId = input.required<string>();
  readonly upi = input.required<UpiPayment>();
  readonly paid = output<Order>();

  protected readonly qr = signal<string | null>(null);
  protected readonly copied = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = new FormGroup({ utr: new FormControl('', { nonNullable: true }) });

  async ngOnChanges(): Promise<void> {
    try {
      // Loaded on demand: only customers paying by UPI need the QR library.
      // qrcode is CommonJS, so the bundler puts its functions under default.
      const module = await import('qrcode');
      const QRCode = (module as unknown as { default?: typeof module }).default ?? module;
      this.qr.set(await QRCode.toDataURL(this.upi().link, { width: 400, margin: 1 }));
    } catch {
      this.qr.set(null);
    }
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // Clipboard can be blocked; the ID is on screen to copy by hand.
    }
  }

  protected async markPaid(): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.paid.emit(
        await this.api.markPaid(this.orderId(), this.form.controls.utr.value.trim() || null),
      );
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
