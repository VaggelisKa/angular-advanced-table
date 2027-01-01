import type { OnChanges, SimpleChange } from '@angular/core';
import { Directive, ElementRef, Injector, NgZone, Renderer2, afterNextRender, inject, input } from '@angular/core';

import { isPinnedCell } from '../utils/interaction.util';
import { recordScrollPositions } from '../utils/scroll-position.util';
import { innermostFocus, markVisibleFocus } from '../utils/shadow-focus.util';

type MovedFocus = readonly [rows: unknown, columns: unknown, direction: 'ltr' | 'rtl'];

/**
 * Moving a view detaches it, which drops focus to the page. Bind the values that decide the order: a
 * change captures focus before the nested repeaters run.
 *
 * Also writes `dir`, and like a bound attribute only when the direction changes. Hydration would write
 * a bound one again, and for `dir` Chromium then styles every cell again, even for the same value.
 */
@Directive({ selector: '[natMovedFocus]', exportAs: 'natMovedFocus' })
export class NatMovedFocus implements OnChanges {
  public readonly natMovedFocus = input.required<MovedFocus>();

  /**
   * True while focus returns to a cell that should not scroll into view, because the reader did not
   * navigate. A cell that was pinned is the exception: unpinning takes it from a place that is
   * always visible to one that may not be.
   */
  public keepsScroll = false;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly renderer = inject(Renderer2);

  public constructor() {
    inject(NgZone).runOutsideAngular(() => markVisibleFocus(this.host));
  }

  public ngOnChanges({ natMovedFocus: { previousValue } }: { natMovedFocus: SimpleChange<MovedFocus | undefined> }): void {
    const [, , direction] = this.natMovedFocus();

    if (previousValue?.[2] !== direction && this.host.getAttribute('dir') !== direction) {
      this.renderer.setAttribute(this.host, 'dir', direction);
    }

    const document = this.host.ownerDocument;
    const active = document.activeElement;

    if (!active || !this.host.contains(active) || !(active instanceof HTMLElement)) return;

    // Focusing the host of a shadow root does nothing, or focuses its first control.
    const target = innermostFocus(active);

    // A live range leaves the element only if its subtree is detached. An editor can also blur
    // itself during an ordinary data refresh.
    const marker = document.createRange();
    const restoreScroll = recordScrollPositions(this.host.parentElement);
    // Read now: the cell gets its new pinned state before focus returns.
    const cell = active.closest('td, th');
    const wasPinned = cell !== null && isPinnedCell(cell);

    marker.setStart(active, 0);

    // Leave removed controls and deliberate focus changes alone.
    const lostFocus = (): boolean =>
      marker.startContainer !== active && document.activeElement === document.body && this.host.contains(active);

    afterNextRender(
      {
        // WebKit can reset a scrolling ancestor as the element is detached. Undo that before later
        // phases, where a reorder scrolls to the moved header.
        // Read the new layout before focus, even if every offset was zero.
        earlyRead: () => {
          if (lostFocus()) restoreScroll();
        },
        mixedReadWrite: () => {
          if (!lostFocus()) return;

          this.keepsScroll = !wasPinned;
          (target.isConnected ? target : active).focus({ preventScroll: true });
          this.keepsScroll = false;
        }
      },
      { injector: this.injector }
    );
  }
}
