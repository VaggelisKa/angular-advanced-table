import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordScrollPositions } from '../utils/scroll-position.util';

/**
 * Keeps the scroll position when columns change. Showing or hiding a column can
 * replace the cells of every row in the same update, and WebKit then moves the
 * region or the page to the start.
 */
@Directive({ selector: 'table[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Identifies the visible columns and their order. */
  public readonly natStaticScroll = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the rows change. Data updates must not get here: reading offsets can force a layout.
  public ngOnChanges({ natStaticScroll }: SimpleChanges): void {
    if (natStaticScroll.firstChange) return;

    afterNextRender({ earlyRead: recordScrollPositions(this.host) }, { injector: this.injector });
  }
}
