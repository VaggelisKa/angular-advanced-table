import type { EmbeddedViewRef, OnDestroy, ViewContainerRef } from '@angular/core';
import { Directive, NgZone, TemplateRef, inject } from '@angular/core';

import { NatStaticTemplate } from './static-body.component';
import type { CellsContext, RowCells, StaticRow } from './static-row-cell';

/**
 * Draws the cells of a row. It also draws some while the browser is idle, outside the document, so
 * that the next rows only have to fill theirs.
 */
@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells implements OnDestroy, RowCells {
  public readonly template = inject<TemplateRef<CellsContext>>(TemplateRef);
  private readonly zone = inject(NgZone);
  private readonly ready: EmbeddedViewRef<CellsContext>[] = [];
  private count = 0;
  private request?: number;

  public static ngTemplateContextGuard(_directive: NatStaticCells, _context: unknown): _context is CellsContext {
    void _directive;
    void _context;

    return true;
  }

  public constructor() {
    inject(NatStaticTemplate).cells = this;
  }

  public ngOnDestroy(): void {
    // A callback that still waits finds nothing to draw then.
    this.prepare(0);
  }

  public draw(container: ViewContainerRef, body: StaticRow): EmbeddedViewRef<unknown> {
    // A row that showed only text keeps the cells it copied.
    const view = body.cells.length ? undefined : this.ready.pop();

    if (!view) return container.createEmbeddedView(this.template, { body });

    body.cells = view.context.body.cells;
    view.context.body = body;
    container.insert(view);

    return view;
  }

  public prepare(count: number): void {
    this.count = count;

    for (const view of this.ready.splice(count)) view.destroy();

    if (this.request || this.ready.length === count) return;

    // In Safari every row draws its own. Angular's `onIdle` falls back to a timer there, which can delay
    // the new page, and it has no deadline.
    this.request = (globalThis as Partial<typeof globalThis>).requestIdleCallback?.((deadline?: IdleDeadline) => {
      this.request = undefined;

      // What an app fills in for Safari may pass none, and then there is no telling when to stop.
      if (!deadline || this.ready.length >= this.count) return;

      // Listeners run in the zone that adds them.
      this.zone.run(() => {
        do {
          const view = this.template.createEmbeddedView({ body: { cells: [] } });

          view.detectChanges();
          this.ready.push(view);
        } while (this.ready.length < this.count && deadline.timeRemaining());
      });
      this.prepare(this.count);
    });
  }
}
