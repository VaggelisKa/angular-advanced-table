import type { OnChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { isPinnedCell } from '../utils/interaction.util';

/**
 * Keeps focus on an element that moves with its keyed row or column.
 *
 * Moving a view detaches it, which drops focus to the page. Bind the values
 * that decide the order. A change captures focus before the nested repeaters
 * run. `@angular/aria` 22.3.5 stopped restoring focus to a moved grid cell.
 */
@Directive({ selector: '[natMovedFocus]', exportAs: 'natMovedFocus' })
export class NatMovedFocus implements OnChanges {
  public readonly natMovedFocus = input.required<readonly unknown[]>();

  /**
   * True while focus returns to a cell that should not scroll into view: the
   * reader did not navigate. A cell that was pinned is the exception, because
   * unpinning takes it from a place that is always visible to one that may not be.
   */
  public keepsScroll = false;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  public ngOnChanges(): void {
    const document = this.host.ownerDocument;
    const active = document.activeElement;

    if (!active || !this.host.contains(active) || !(active instanceof HTMLElement)) return;

    // A live range leaves the element only if its subtree is detached.
    // An editor can also blur itself during an ordinary data refresh.
    const marker = document.createRange();
    const scroll = this.scrollPositions();
    // Read now: the cell gets its new pinned state before focus returns.
    const cell = active.closest('td, th');
    const wasPinned = cell !== null && isPinnedCell(cell);

    marker.setStart(active, 0);

    // Leave removed controls and deliberate focus changes alone.
    const lostFocus = (): boolean =>
      marker.startContainer !== active && document.activeElement === document.body && this.host.contains(active);

    afterNextRender(
      {
        // WebKit can reset a scrolling ancestor as the element is detached. Undo
        // that before later phases, where a reorder scrolls to the moved header.
        // Read the new layout before focus, even if every offset was zero.
        earlyRead: () => {
          if (!lostFocus()) return;

          const moved = scroll.filter(({ element, top, left }) => element.scrollTop !== top || element.scrollLeft !== left);

          for (const { element, top, left } of moved) element.scrollTo({ top, left, behavior: 'instant' });
        },
        mixedReadWrite: () => {
          if (!lostFocus()) return;

          this.keepsScroll = !wasPinned;
          active.focus({ preventScroll: true });
          this.keepsScroll = false;
        }
      },
      { injector: this.injector }
    );
  }

  private scrollPositions(): { element: HTMLElement; top: number; left: number }[] {
    const positions = [];

    for (let element = this.host.parentElement; element; element = element.parentElement) {
      positions.push({ element, top: element.scrollTop, left: element.scrollLeft });
    }

    return positions;
  }
}
