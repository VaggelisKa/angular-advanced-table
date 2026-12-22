import type { EmbeddedViewRef } from '@angular/core';
import { Directive, TemplateRef, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { PlainValue } from './static-cell.type';
import { isPlainValue } from './static-cell.util';

type RowPlan = {
  readonly fields: readonly { readonly id: string }[];
  readonly fixed: object | null;
  readonly immutable: boolean;
};

/**
 * One embedded view per keyed row. Keep its cells in the table's style scope
 * and leave the row itself (selection, activation and order) live. Only a
 * view that last rendered entirely as primitive text can skip a check.
 */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow {
  private readonly container = inject(ViewContainerRef);
  private readonly text = inject(TemplateRef);
  private view?: EmbeddedViewRef<unknown>;
  private context?: { $implicit: Row; rowIndex: number; body: NatStaticRow };
  public values: PlainValue[] | null = null;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private detached = false;

  /**
   * Bind the current live row before Angular visits its embedded cells.
   * Return whether this render contains only fixed text cells.
   * Passing the plan directly avoids two input signals per mounted row.
   */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, cells: TemplateRef<unknown>): boolean {
    if (this.context) {
      this.context.$implicit = row as Row;
      this.context.rowIndex = index;

      if (!plan && !this.previousPlan) return false;
    }

    const immutable = plan?.immutable === true;
    const unchanged = immutable && plan === this.previousPlan && Object.is(row.original, this.previousRecord);
    const skip = unchanged || this.compareValues(row, plan);

    this.updateView(row as Row, index, cells, skip);
    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return this.values !== null;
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

  // The cached slots only hold primitive values. An equal prefix needs no
  // type checks. After the first difference, only read and validate the rest.
  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null): boolean {
    const previous = plan === this.previousPlan ? this.values : null;

    this.values = null;

    if (!plan?.fixed) return false;

    const fields = plan.fields;
    const values = previous ?? new Array<PlainValue>(fields.length);
    let same = previous !== null;

    for (let i = 0; i < fields.length; i++) {
      const value = row.getValue(fields[i].id);

      if (same && Object.is(value, values[i])) continue;

      if (!isPlainValue(value)) return false;

      same = false;
      values[i] = value;
    }

    this.values = values;

    return same;
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    this.previousRecord = undefined;

    return context;
  }
}
