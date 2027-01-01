import type { OnChanges, SimpleChange } from '@angular/core';
import { Directive, ElementRef, EnvironmentInjector, Injector, afterNextRender, inject, input } from '@angular/core';

import { recordLostScroll } from '../utils/lost-scroll.util';

type GridContent = readonly [rows: unknown, cells: unknown, state: unknown] | null;

/**
 * The region is a size container, so WebKit can lay it out while moved and new content is still
 * missing, and cuts the offset to that short table. It also loses the offset when the region
 * becomes a flex box for a state message.
 * Put it in front of the table: on the region itself, every cell would look through one more
 * injector.
 */
@Directive({ selector: '[natGridScroll]' })
export class NatGridScroll implements OnChanges {
  /** `null` for a windowed body, which reserves its own scroll height and outside Chromium always is in a flex box. */
  public readonly natGridScroll = input.required<GridContent>();

  private readonly host = inject<ElementRef<Comment>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // Runs before the table changes.
  public ngOnChanges({
    natGridScroll: { firstChange, previousValue, currentValue }
  }: {
    natGridScroll: SimpleChange<GridContent>;
  }): void {
    if (firstChange || !currentValue) return;

    const region = this.host.parentElement;
    const restore = region && recordLostScroll(region);

    if (!restore) return;

    const hasNewCells = previousValue?.[1] !== currentValue[1];

    afterNextRender({ earlyRead: restore, read: () => hasNewCells && this.checkAgain(region) }, { injector: this.injector });
  }

  /**
   * The grid sets attributes on new cells after the first check, and WebKit can lose the offset in
   * the layout that follows. Reads the offset again in between, because focus can have scrolled the
   * region on purpose. Rows alone do not need it, and an app often scrolls to the top right after
   * they change.
   */
  private checkAgain(region: HTMLElement): void {
    const restore = recordLostScroll(region);

    // A hook of this view would wait for its next check, which can be much later in a detached view.
    if (restore) afterNextRender({ earlyRead: restore }, { injector: this.injector.get(EnvironmentInjector) });
  }
}
