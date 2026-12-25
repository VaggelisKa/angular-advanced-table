import type { OnChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

/**
 * Keeps focus on an element that moves with its keyed row or column.
 *
 * Moving a view detaches it, which drops focus to the page. Bind the values
 * that decide the order. A change captures focus before the nested repeaters
 * run. `@angular/aria` 22.3.5 stopped restoring focus to a moved grid cell.
 */
@Directive({ selector: '[natMovedFocus]' })
export class NatMovedFocus implements OnChanges {
  public readonly natMovedFocus = input.required<readonly unknown[]>();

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

    marker.setStart(active, 0);

    afterNextRender(
      () => {
        // Leave removed controls and deliberate focus changes alone.
        if (marker.startContainer !== active && document.activeElement === document.body && this.host.contains(active)) {
          // WebKit can reset a scrolling ancestor as the element is detached.
          // Read the new layout before focus, even if every offset was zero.
          const moved = scroll.filter(({ element, top, left }) => element.scrollTop !== top || element.scrollLeft !== left);

          for (const { element, top, left } of moved) element.scrollTo({ top, left, behavior: 'instant' });

          active.focus({ preventScroll: true });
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
