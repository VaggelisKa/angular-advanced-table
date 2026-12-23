import { NgTemplateOutlet } from '@angular/common';
import type { OnInit } from '@angular/core';
import { Component, Directive, TemplateRef, ViewContainerRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { PlainValue, RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';

/**
 * Keep a single cell template in the table's style and injection scope.
 * Angular refreshes templates rendered in other components whenever their
 * declaration view runs. Detach just this declaration, never the components.
 */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate implements OnInit {
  public readonly natStaticTemplate = input.required<boolean>();
  public componentRows = false;
  public cells!: TemplateRef<unknown>;

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);

  public ngOnInit(): void {
    // Keep this repeater for the body's lifetime. Replacing it when a
    // neighboring column changes would discard focused controls and drafts.
    this.componentRows = this.natStaticTemplate();
    this.container.createEmbeddedView(this.template).detach();
  }
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells<TData extends RowData> {
  public readonly natStaticCells = input.required<readonly Row<TData>[]>();

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatStaticCells<TData>,
    _context: unknown
  ): _context is { $implicit: Row<TData>; rowIndex: number; body: { liveContext<T>(context: T): T } } {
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
  public readonly context: { $implicit?: Row; rowIndex: number; body: NatStaticBody } = { rowIndex: 0, body: this };

  private live = false;
  private mutable?: { plan: RowPlan; values: PlainValue[] | null; version: number };

  /** Refresh on any context change for callbacks and non-primitive plain fields. */
  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: RowPlan | null): TData | object | number {
    this.context.$implicit = row as Row;
    this.context.rowIndex = index;
    const live = this.live;

    this.live = false;

    // A republished mutable row needs fresh accessor reads even if the
    // record is identical. Leave child signals attached between changes.
    if (plan?.immutable === false) {
      if (this.mutable?.plan !== plan) this.mutable = { plan, values: null, version: 0 };

      if (!comparePlainValues(row, plan.fields, this.mutable)) this.mutable.version++;

      return this.mutable.version;
    }

    if (this.mutable) this.mutable = undefined;

    return plan && !live ? row.original : { row };
  }

  public liveContext<T>(context: T): T {
    this.live = true;

    return context;
  }
}
