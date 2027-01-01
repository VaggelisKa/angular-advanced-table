import type { OnChanges, SimpleChange } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input, untracked } from '@angular/core';

import { recordLostScroll } from '../utils/lost-scroll.util';

type ScrollChanges = { natStaticScroll?: SimpleChange<string>; natStaticScrollRows?: SimpleChange<unknown> };

/**
 * Puts back the scroll position that WebKit loses when many cells are moved or replaced in one
 * update. Goes on the outermost element of the table: reading an offset lays out the page, and
 * WebKit can keep the column widths of a half-updated table.
 */
@Directive({ selector: '[natStaticScroll]' })
export class NatStaticScroll implements OnChanges {
  /** Changes when rows move, or with the visible columns, their order and the markup of their cells. */
  public readonly natStaticScroll = input.required<string>();
  /** Changes whenever rows may replace their cells, or `null` while they never do. */
  public readonly natStaticScrollRows = input.required<unknown>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  /** An error can end the update, and the next one then uses the positions from before it. */
  private recorded = false;
  private replaced = false;

  // Runs before the table inside changes.
  public ngOnChanges({ natStaticScroll, natStaticScrollRows }: ScrollChanges): void {
    if (natStaticScroll?.firstChange) return;

    if (natStaticScroll) this.expectLoss();
    // Only the rows find out whether they need other cells, and by then it is too late to read an offset.
    else if (natStaticScrollRows?.currentValue) this.record();
  }

  /** Call it before replacing cells: the first such row still finds the old layout. */
  public replaceCells(): void {
    if (this.natStaticScrollRows()) this.expectLoss();
  }

  private expectLoss(): void {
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
