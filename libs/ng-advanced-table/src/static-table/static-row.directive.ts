import { NgTemplateOutlet } from '@angular/common';
import type { EmbeddedViewRef, OnInit } from '@angular/core';
import { Component, Directive, TemplateRef, ViewContainerRef, inject, input } from '@angular/core';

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
 * Keep a single cell template in the table's style and injection scope.
 * Angular refreshes templates rendered in other components whenever their
 * declaration view runs. Detach just this declaration, never the components.
 */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate implements OnInit {
  public cells!: TemplateRef<unknown>;

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);

  public ngOnInit(): void {
    this.container.createEmbeddedView(this.template).detach();
  }
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells<TData extends RowData> {
  public readonly natStaticCells = input.required<readonly Row<TData>[]>();

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatStaticCells<TData>,
    _context: unknown
  ): _context is { $implicit: { row: Row<TData>; rowIndex: number; values?: PlainValue[] | null; liveContext<T>(context: T): T } } {
    void _directive;
    void _context;

    return true;
  }

  public constructor() {
    inject(NatStaticTemplate).cells = inject(TemplateRef);
  }
}

/** A component boundary lets child signals refresh without revisiting unchanged bindings. */
@Component({
  selector: 'tr[natStaticBody]',
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="natStaticBody()" [ngTemplateOutletContext]="context" />',
  exportAs: 'natStaticBody'
})
export class NatStaticBody {
  public readonly natStaticBody = input.required<TemplateRef<unknown>>();
  public readonly record = input.required<unknown>();
  public readonly plan = input.required<object | null>();
  public readonly context: { $implicit: NatStaticBody } = { $implicit: this };
  public row!: Row;
  public rowIndex = 0;

  private live = false;

  /** Refresh on any context change for callbacks and non-primitive plain fields. */
  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: object | null): TData | object {
    this.row = row as Row;
    this.rowIndex = index;
    const live = this.live;

    this.live = false;

    return plan && !live ? row.original : { row };
  }

  public liveContext<T>(context: T): T {
    this.live = true;

    return context;
  }
}

/** Plain rows keep the lightweight embedded view. Context renderers always stay attached. */
@Directive({ selector: 'ng-container[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow implements OnInit {
  public readonly natStaticRow = input.required<TemplateRef<unknown>>();
  private readonly container = inject(ViewContainerRef);
  private view!: EmbeddedViewRef<unknown>;
  public values: PlainValue[] | null = null;
  private previousPlan: RowPlan | null = null;
  private detached = false;
  public row!: Row;
  public rowIndex = 0;

  public ngOnInit(): void {
    this.view = this.container.createEmbeddedView(this.natStaticRow(), { $implicit: this });
  }

  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: RowPlan | null): boolean {
    const unchanged = plan?.immutable === true && plan === this.previousPlan && Object.is(row.original, this.row.original);
    const skip = unchanged || this.compareValues(row, plan);

    this.row = row as Row;
    this.rowIndex = index;

    if (skip !== this.detached) {
      if (skip) this.view.detach();
      else this.view.reattach();
      this.detached = skip;
    }

    this.previousPlan = plan;

    return this.values !== null;
  }

  // Replace the record even when all of its visible values compare equal.
  // Never reuse non-primitive output or a previous column layout.
  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null): boolean {
    const previous = plan === this.previousPlan ? this.values : null;

    this.values = null;

    if (!plan?.fixed) return false;

    const fields = plan.fields;
    const values = previous ?? new Array<PlainValue>(fields.length);
    let same = previous !== null;

    for (let i = 0; i < fields.length; i++) {
      const value = row.getValue(fields[i].id);

      if (!isPlainValue(value)) return false;

      if (!Object.is(value, values[i])) {
        same = false;
        values[i] = value;
      }
    }

    this.values = values;

    return same;
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;

    return context;
  }
}
