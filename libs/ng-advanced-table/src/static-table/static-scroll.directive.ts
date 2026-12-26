import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordLostScroll } from '../utils/lost-scroll.util';

/**
 * Keeps the scroll position in Safari when rows move or columns change. A sort
 * moves most rows in one update, and redefining, hiding or showing a column can
 * replace the cells of every row. WebKit then scrolls the region or the page to
 * the start, or past the table.
 *
 * Put it on the outermost element of the table. Reading an offset lays out the
 * page, and WebKit can keep the column widths of a half-updated table.
 */
@Directive({ selector: '[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Values that identify the rows, the visible columns, their order and the markup of their cells. */
  public readonly natStaticScroll = input.required<readonly unknown[]>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table inside changes.
  public ngOnChanges({ natStaticScroll }: SimpleChanges): void {
    if (natStaticScroll.firstChange) return;

    const restore = recordLostScroll(this.host);

    if (restore) afterNextRender({ earlyRead: restore }, { injector: this.injector });
  }
}
