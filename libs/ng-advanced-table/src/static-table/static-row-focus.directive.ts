import type { OnChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

/** Capture focus before the nested row repeater detaches and reinserts keyed views. */
@Directive({ selector: 'tbody[natStaticRowFocus]' })
export class NatStaticRowFocus implements OnChanges {
  public readonly natStaticRowFocus = input.required<readonly unknown[]>();

  private readonly body = inject<ElementRef<HTMLTableSectionElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  public ngOnChanges(): void {
    const document = this.body.ownerDocument;
    const active = document.activeElement;

    if (!active || !this.body.contains(active) || !(active instanceof HTMLElement)) return;

    // A live range leaves the editor only if its subtree is detached.
    // An editor can also blur itself during an ordinary data refresh.
    const marker = document.createRange();
    const scroll = this.scrollPositions();

    marker.setStart(active, 0);

    afterNextRender(
      () => {
        // Leave removed controls and deliberate focus changes alone.
        if (marker.startContainer !== active && document.activeElement === document.body && this.body.contains(active)) {
          // WebKit can reset a scrolling ancestor as the editor is detached.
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

    for (let element = this.body.parentElement; element; element = element.parentElement) {
      positions.push({ element, top: element.scrollTop, left: element.scrollLeft });
    }

    return positions;
  }
}
