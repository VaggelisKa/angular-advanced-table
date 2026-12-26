import type { OnChanges, SimpleChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordLostScroll } from '../utils/lost-scroll.util';

/**
 * Keeps the scroll position in Safari when rows or columns change. The region is
 * a size container, so WebKit can lay it out while moved and new content is
 * still missing, and cuts the offset to that short table.
 *
 * Put it in the region, in front of the table. On the region itself, every cell
 * would look through one more injector.
 */
@Directive({ selector: '[natGridScroll]' })
export class NatGridScroll implements OnChanges {
  /** Values that decide the content, or `null` for a windowed body, which reserves its own scroll height. */
  public readonly natGridScroll = input.required<readonly unknown[] | null>();

  private readonly host = inject<ElementRef<Comment>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table changes.
  public ngOnChanges({ natGridScroll }: SimpleChanges): void {
    if (natGridScroll.firstChange || this.natGridScroll() === null) return;

    const region = this.host.parentElement;
    const restore = region && recordLostScroll(region);

    if (restore) afterNextRender({ earlyRead: restore, read: () => this.checkAgain(region) }, { injector: this.injector });
  }

  /**
   * The grid sets attributes on new cells after the first check. WebKit can
   * lose the offset in the layout that follows. Reads it again in between,
   * because focus can have scrolled the region on purpose.
   */
  private checkAgain(region: HTMLElement): void {
    const restore = recordLostScroll(region);

    if (restore) afterNextRender({ earlyRead: restore }, { injector: this.injector });
  }
}
