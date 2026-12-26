import type { OnChanges, SimpleChange } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input, untracked } from '@angular/core';

import { recordLostScroll } from '../utils/lost-scroll.util';

type ScrollChanges = { natStaticScroll?: SimpleChange<string>; natStaticScrollRows?: SimpleChange<unknown> };

/**
 * Keeps the scroll position in Safari when many cells are moved or replaced in
 * one update. That happens when rows are sorted, when columns are redefined,
 * hidden or shown, and when rows change between fixed text and general cells.
 * WebKit then moves the region or the page towards the start, or past the table.
 *
 * Put it on the outermost element of the table. Reading an offset lays out the
 * page, and WebKit can keep the column widths of a half-updated table.
 */
@Directive({ selector: '[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Changes when rows move, or with the visible columns, their order and the markup of their cells. */
  public readonly natStaticScroll = input.required<string>();
  /** Changes whenever rows may replace their cells, or `null` while they never do. */
  public readonly natStaticScrollRows = input.required<unknown>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** Whether the positions from before this update are known. An error can end the update, and the next one then uses them. */
  private recorded = false;
  private replaced = false;

  // Runs before the table inside changes.
  public ngOnChanges({ natStaticScroll, natStaticScrollRows }: ScrollChanges): void {
    if (natStaticScroll?.firstChange) return;

    if (natStaticScroll) this.replaceCells();
    // Only the rows find out whether they need other cells, and by then it is too late to read an offset.
    else if (natStaticScrollRows?.currentValue) this.record();
  }

  /** Call it before replacing cells. After a signal changed, the first such row still finds the old layout. */
  public replaceCells(): void {
    this.record();
    this.replaced = this.recorded;
  }

  private record(): void {
    if (this.recorded) return;

    const restore = recordLostScroll(this.host);

    if (!restore) return;

    this.recorded = true;
    untracked(() =>
      afterNextRender(
        {
          earlyRead: () => {
            if (this.replaced) restore();

            this.recorded = false;
            this.replaced = false;
          }
        },
        { injector: this.injector }
      )
    );
  }
}
