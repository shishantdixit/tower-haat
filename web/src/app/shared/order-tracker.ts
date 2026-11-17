import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Order, OrderStatus } from '../core/api/models';
import { Icon } from './icon';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'Placed', label: 'Placed' },
  { status: 'Accepted', label: 'Accepted' },
  { status: 'Preparing', label: 'Cooking' },
  { status: 'OutForDelivery', label: 'On the way' },
  { status: 'Delivered', label: 'Delivered' },
];

/** The happy path of an order as steps, each with the time it was reached (C-07). */
@Component({
  selector: 'app-order-tracker',
  imports: [DatePipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (step of steps(); track step.status) {
        <li [class.done]="step.at" [class.current]="step.current">
          <span class="node">
            @if (step.at && !step.current) {
              <app-icon name="check" [size]="14" [stroke]="3" />
            }
          </span>
          <span class="label">{{ step.label }}</span>
          <span class="at">{{ step.at ? (step.at | date: 'h:mm a' : '+0530') : '' }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      text-align: center;
    }
    li + li::before {
      position: absolute;
      top: 11px;
      right: 50%;
      width: 100%;
      height: 3px;
      background: var(--th-border);
      content: '';
    }
    li.done + li.done::before {
      background: var(--th-green);
    }
    .node {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border: 3px solid var(--th-border);
      border-radius: 50%;
      background: var(--th-surface);
      color: #fff;
    }
    .done .node {
      border-color: var(--th-green);
      background: var(--th-green);
    }
    .current .node {
      background: var(--th-surface);
      box-shadow: 0 0 0 5px var(--th-green-soft);
      animation: pulse 1.6s ease-in-out infinite;
    }
    .label {
      color: var(--th-faint);
      font-size: 0.6875rem;
      font-weight: 700;
      line-height: 1.2;
    }
    .done .label {
      color: var(--th-text);
    }
    .at {
      min-height: 1em;
      color: var(--th-muted);
      font-size: 0.625rem;
      font-weight: 600;
    }
    @keyframes pulse {
      50% {
        box-shadow: 0 0 0 8px var(--th-green-soft);
      }
    }
  `,
})
export class OrderTracker {
  readonly order = input.required<Order>();

  protected readonly steps = computed(() => {
    const order = this.order();
    const reached = new Map(order.history.map((h) => [h.status, h.at]));
    return STEPS.map((step) => ({
      ...step,
      at: reached.get(step.status) ?? null,
      current: step.status === order.status && step.status !== 'Delivered',
    }));
  });
}
