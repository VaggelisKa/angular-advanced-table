import type { OnChanges } from '@angular/core';
import { Directive, ElementRef, Injector, NgZone, afterNextRender, inject, input } from '@angular/core';

import { isPinnedCell } from '../utils/interaction.util';
import { recordScrollPositions } from '../utils/scroll-position.util';
import { innermostFocus, markShadowFocus } from '../utils/shadow-focus.util';

/**
 * Moving a view detaches it, which drops focus to the page, and `@angular/aria` 22.3.5 stopped
 * restoring focus to a moved grid cell. Bind the values that decide the order: a change captures
 * focus before the nested repeaters run.
 */
@Directive({ selector: '[natMovedFocus]', exportAs: 'natMovedFocus' })
export class NatMovedFocus implements OnChanges {
  public readonly natMovedFocus = input.required<readonly unknown[]>();

  /**
   * True while focus returns to a cell that should not scroll into view, because the reader did not
   * navigate. A cell that was pinned is the exception: unpinning takes it from a place that is
   * always visible to one that may not be.
   */
  public keepsScroll = false;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  public constructor() {
    inject(NgZone).runOutsideAngular(() => markShadowFocus(this.host));
  }

  public ngOnChanges(): void {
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
