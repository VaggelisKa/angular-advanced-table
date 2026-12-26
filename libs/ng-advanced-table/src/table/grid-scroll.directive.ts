import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordScrollPositions } from '../utils/scroll-position.util';

/**
 * Keeps the scroll position in Safari before version 27 when rows or columns
 * change. The region is a size container, so WebKit can lay it out while moved
 * and new content is still missing, and cuts the offset to that short table.
 *
 * Browsers with scroll anchoring move the offset themselves to keep the visible
 * content in place, so leave it to them.
 *
 * Put it in the region, in front of the table. On the region itself, every cell
 * would look through one more injector.
 */
@Directive({ selector: '[natGridScroll]' })
export class NatGridScroll implements OnChanges {
  /** Values that decide the content, or `null` for a windowed body, which reserves its own scroll height. */
  public readonly natGridScroll = input.required<readonly unknown[] | null>();

  private readonly host = inject<ElementRef<Comment>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table changes. A server has no `CSS`.
  public ngOnChanges({ natGridScroll }: SimpleChanges): void {
    if (natGridScroll.firstChange || this.natGridScroll() === null) return;

    if (typeof CSS === 'undefined' || CSS.supports('overflow-anchor', 'auto')) return;

    afterNextRender({ earlyRead: recordScrollPositions(this.host.parentElement) }, { injector: this.injector });
  }
}
