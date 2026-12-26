import type { EmbeddedViewRef } from '@angular/core';
import { Directive, Injector, TemplateRef, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-content.directive';

/**
 * One embedded view per keyed row. Keep its cells in the table's style scope
 * and leave the row itself (selection, activation and order) live. Only a
 * view that last rendered entirely as primitive text can skip a check.
 */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow {
  private readonly container = inject(ViewContainerRef);
  private readonly text = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private view?: EmbeddedViewRef<unknown>;
  private context?: { $implicit: Row; rowIndex: number; body: NatStaticRow };
  public values: unknown[] | null = null;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private detached = false;
  private group?: StaticContents;

  public get contents(): StaticContents {
    return (this.group ??= new StaticContents(this.injector));
  }

  /**
   * Bind the current live row before Angular visits its embedded cells.
   * Passing the plan directly avoids two input signals per mounted row.
   */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, cells: TemplateRef<unknown>): string {
    if (this.context) {
      this.context.$implicit = row as Row;
      this.context.rowIndex = index;

      if (!plan && !this.previousPlan) return row.id;
    }

    const immutable = plan?.immutable === true;
    const unchanged = immutable && this.canReuse(plan, row.original);
    const skip = unchanged || this.compareValues(row, plan);

    this.updateView(row as Row, index, cells, skip);
    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  private canReuse(plan: RowPlan, record: unknown): boolean {
    // A value that is not text discards the fixed text slots, and an error
    // elsewhere can end the pass before its cell renders. Do not skip it then.
    return plan === this.previousPlan && Object.is(record, this.previousRecord) && (!plan.fixed || this.values !== null);
  }

  // Keep editors and renderers alive until the row switches to fixed text.
  private updateView(row: Row, index: number, cells: TemplateRef<unknown>, skip: boolean): void {
    const text = this.values !== null;
    const wasText = this.context === undefined;

    if (!this.view || text !== wasText) {
      // Angular updates query signals while inserting a view. Keep that
      // bookkeeping independent of the table's binding computation.
      this.view = untracked(() => {
        this.view?.destroy();
        this.context = text ? undefined : { $implicit: row, rowIndex: index, body: this };

        return this.context ? this.container.createEmbeddedView(cells, this.context) : this.container.createEmbeddedView(this.text);
      });
      this.detached = false;
    }

    if (skip !== this.detached) {
      if (skip) this.view.detach();
      else this.view.reattach();
      this.detached = skip;
    }
  }

  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null): boolean {
    if (plan !== this.previousPlan) this.values = null;

    return !!plan?.fixed && comparePlainValues(row, plan.values, this, this.container);
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    this.previousRecord = undefined;

    return context;
  }
}
