import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordScrollPositions } from '../utils/scroll-position.util';

/**
 * Keeps the scroll position in Safari before version 27 when an update replaces
 * all columns, or replaces the rows along with the focused cell. WebKit resets
 * it if the region gets new styles in the same update: a focused cell that goes
 * away changes the region's border, and a token can change around the grid.
 *
 * Browsers with scroll anchoring move the offset themselves to keep the visible
 * content in place, so leave it to them.
 *
 * Put it in the region, in front of the table. On the region itself, every cell
 * would look through one more injector.
 */
@Directive({ selector: '[natGridScroll]' })
export class NatGridScroll implements OnChanges {
  /** Ids of the visible columns, or `null` for a windowed body, which reserves its own scroll height. */
  public readonly natGridScroll = input.required<string | null>();
  public readonly rows = input.required<readonly unknown[]>({ alias: 'natGridScrollRows' });

  private readonly host = inject<ElementRef<Comment>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table changes. A server has no `CSS`.
  public ngOnChanges(changes: SimpleChanges): void {
    if (this.natGridScroll() === null || Object.values(changes).some(({ firstChange }) => firstChange)) return;

    const region = this.host.parentElement;

    if (!region || typeof CSS === 'undefined' || CSS.supports('overflow-anchor', 'auto')) return;

    const newColumns = 'natGridScroll' in changes;
    // Rows change with every data update, so only read a new layout if the focused cell went away.
    const active = region.ownerDocument.activeElement;
    const focused = region.contains(active) ? active : null;

    if (!newColumns && !focused) return;

    const restoreScroll = recordScrollPositions(region);

    afterNextRender(
      {
        earlyRead: () => {
          if (newColumns || !region.contains(focused)) restoreScroll();
        }
      },
      { injector: this.injector }
    );
  }
}
