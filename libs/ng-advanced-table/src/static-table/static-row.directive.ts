import { NgTemplateOutlet } from '@angular/common';
import type { EmbeddedViewRef, OnInit } from '@angular/core';
import { Component, Directive, TemplateRef, ViewContainerRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { PlainValue } from './static-cell.type';
import { isPlainValue } from './static-cell.util';

type PlainFields = readonly { readonly id: string }[];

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
  ): _context is {
    $implicit: { row: Row<TData>; rowIndex: number; values?: readonly PlainValue[] | null; liveContext<T>(context: T): T };
  } {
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
  public values: PlainValue[] | null = null;
  private previousFields: PlainFields | null = null;
  public readonly natStaticRow = input.required<TemplateRef<unknown>>();
  private readonly container = inject(ViewContainerRef);
  private view!: EmbeddedViewRef<unknown>;
  private previousPlan: object | null = null;
  private detached = false;
  public row!: Row;
  public rowIndex = 0;

  public ngOnInit(): void {
    this.view = this.container.createEmbeddedView(this.natStaticRow(), { $implicit: this });
  }

  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: object | null, fields: PlainFields | null): boolean {
    const unchanged = plan !== null && plan === this.previousPlan && Object.is(row.original, this.row.original);
    const skip = unchanged || this.checkValues(row, fields);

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

  /** Check every accessor even for in-place edits. Only unchanged primitive
   * output with the same column layout can reuse the existing cell bindings. */
  private checkValues<TData extends RowData>(row: Row<TData>, fields: PlainFields | null): boolean {
    const previous = fields === this.previousFields ? this.values : null;

    this.previousFields = fields;
    this.values = null;

    if (!fields) return false;

    let same = previous !== null;
    const values = previous ?? new Array<PlainValue>(fields.length);

    for (let i = 0; i < fields.length; i++) {
      const value = row.getValue(fields[i].id);

      if (!isPlainValue(value)) return false;

      if (!Object.is(values[i], value)) same = false;
      values[i] = value;
    }

    this.values = values;

    return same;
  }

  public liveContext<T>(context: T): T {
    this.previousPlan = null;

    return context;
  }
}
