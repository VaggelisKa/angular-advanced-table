import type { EmbeddedViewRef, OnDestroy, ViewContainerRef } from '@angular/core';
import { Directive, NgZone, TemplateRef, inject } from '@angular/core';

import { NatTableState } from '../domain-logic/table.state';
import { NatStaticTemplate } from './static-body.component';
import type { CellsContext, RowCells, StaticRow } from './static-row-cell';

/** More would mostly take memory: on a longer page, layout takes most of the time. */
const MAX_READY = 50;

/**
 * Draws the cells of a row. A table with pages also draws a page of them while the browser is idle,
 * outside the document, so that the next rows only have to fill theirs.
 */
@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells implements OnDestroy, RowCells {
  public readonly template = inject<TemplateRef<CellsContext>>(TemplateRef);
  private readonly state = inject(NatTableState);
  private readonly zone = inject(NgZone);
  private readonly ready: EmbeddedViewRef<CellsContext>[] = [];
  /** Rows of only text copy their cells. */
  private used = false;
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
    this.used = false;
    this.prepare();
  }

  public draw(container: ViewContainerRef, body: StaticRow): EmbeddedViewRef<unknown> {
    this.used = true;

    // A row that showed only text keeps the cells it copied.
    const view = body.cells.length ? undefined : this.ready.pop();

    if (!view) return container.createEmbeddedView(this.template, { body });

    body.cells = view.context.body.cells;
    view.context.body = body;
    container.insert(view);

    return view;
  }

  public prepare(): void {
    const count = this.count();

    for (const view of this.ready.splice(count)) view.destroy();

    if (this.request || this.ready.length === count) return;

    // In Safari every row draws its own. Angular's `onIdle` falls back to a timer there, which can delay
    // the new page, and it has no deadline.
    this.request = (globalThis as Partial<typeof globalThis>).requestIdleCallback?.((deadline?: IdleDeadline) => {
      this.request = undefined;

      // What an app fills in for Safari may pass none, and then there is no telling when to stop.
      if (!deadline || this.ready.length >= this.count()) return;

      // Listeners run in the zone that adds them.
      this.zone.run(() => {
        do {
          const view = this.template.createEmbeddedView({ body: { cells: [] } });

          view.detectChanges();
          this.ready.push(view);
        } while (this.ready.length < this.count() && deadline.timeRemaining());
      });
      this.prepare();
    });
  }

  private count(): number {
    const { state, used } = this;

    return used && state.resolvedPageCount() > 1 ? Math.min(state.mergedState().pagination.pageSize, MAX_READY) : 0;
  }
}
