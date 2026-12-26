import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

/**
 * Keeps the scroll position when the rows switch to another template, which
 * replaces their cells. WebKit can lay out the region, a size container, before
 * it creates boxes for new cells. The content is then too short for the current
 * position, and WebKit moves the region to the start.
 */
@Directive({ selector: 'table[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Names what the rows render their cells with. */
  public readonly natStaticScroll = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the header and rows change, so the reads use the current layout.
  public ngOnChanges({ natStaticScroll }: SimpleChanges): void {
    const region = this.host.parentElement;

    if (natStaticScroll.firstChange || !region) return;

    const { scrollLeft, scrollTop } = region;

    if (scrollLeft === 0 && scrollTop === 0) return;

    afterNextRender(
      {
        earlyRead: () => {
          if (region.scrollLeft === scrollLeft && region.scrollTop === scrollTop) return;

          region.scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'instant' });
        }
      },
      { injector: this.injector }
    );
  }
}
