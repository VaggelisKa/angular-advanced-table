import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordScrollPositions } from '../utils/scroll-position.util';

/**
 * Keeps the scroll position when columns change. Hiding or redefining a column
 * can replace the cells of every row in one update, and WebKit then moves the
 * region or the page to the start.
 *
 * Put it on the outermost element of the table. Reading an offset lays out the
 * page, and WebKit can keep the column widths of a half-updated table.
 */
@Directive({ selector: '[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Identifies the visible columns, their order and the markup of their cells. */
  public readonly natStaticScroll = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table inside changes.
  public ngOnChanges({ natStaticScroll }: SimpleChanges): void {
    if (natStaticScroll.firstChange) return;

    afterNextRender({ earlyRead: recordScrollPositions(this.host) }, { injector: this.injector });
  }
}
