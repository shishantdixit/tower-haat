import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon } from './icon';

// Warm pairs, so a kitchen without photos still gets a distinct, appetising tile.
const PALETTES = [
  ['#ff8a5b', '#e4572e'],
  ['#ffb547', '#f07b1d'],
  ['#f6a07a', '#c8431c'],
  ['#e9c46a', '#d1842f'],
  ['#f28482', '#c1374f'],
  ['#9bc88b', '#3f8f4f'],
  ['#c3a0e8', '#7b4bb5'],
  ['#86c5da', '#2f7c9b'],
];

/** Stands in for a missing photo: a gradient picked from the name, with its initial. */
@Component({
  selector: 'app-kitchen-art',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.background]': 'background()', 'aria-hidden': 'true' },
  template: `
    <span class="initial">{{ initial() }}</span>
    <app-icon class="mark" name="utensils" [size]="iconSize()" [stroke]="1.5" />
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      width: 100%;
      height: 100%;
      color: #fff;
    }
    .initial {
      font-size: 2.75rem;
      font-weight: 800;
      letter-spacing: -0.03em;
      text-shadow: 0 2px 8px rgb(0 0 0 / 0.15);
    }
    .mark {
      position: absolute;
      right: -6%;
      bottom: -14%;
      opacity: 0.18;
    }
  `,
})
export class KitchenArt {
  readonly name = input.required<string>();
  readonly iconSize = input(120);

  protected readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase());
  protected readonly background = computed(() => {
    let hash = 0;
    for (const ch of this.name()) {
      hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    }
    const [from, to] = PALETTES[Math.abs(hash) % PALETTES.length];
    return `linear-gradient(135deg, ${from}, ${to})`;
  });
}
