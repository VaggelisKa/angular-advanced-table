import { NgTemplateOutlet } from '@angular/common';
import type { AfterContentChecked, DoCheck, OnInit } from '@angular/core';
import { Component, Directive, Injector, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { StaticRow } from './static-row-cell';
import { NatStaticScroll } from './static-scroll.directive';
import { StaticTextWatch } from './static-text-watch';

/**
 * Keep a single cell template in the table's style and injection scope.
 * Angular refreshes templates rendered in other components whenever their
 * declaration view runs. Detach just this declaration, never the components.
 */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate implements AfterContentChecked, DoCheck, OnInit {
  public readonly natStaticTemplate = input.required<boolean>();
  public componentRows = false;
  public cells!: TemplateRef<unknown>;
  public readonly scroll = inject(NatStaticScroll);

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private readonly state = inject(NatTableState);
  private texts?: StaticTextWatch;

  public get watch(): StaticTextWatch {
    return (this.texts ??= untracked(() => new StaticTextWatch(this.injector, this.state.bodyRows)));
  }

  /** The row whose text cells need their styles once they exist. The next row or the end of the pass sets them. */
  public unstyled?: { styleCells(): void };
  /** An error ended the last pass, so any row can still show what it did before that. */
  public interrupted = false;
  private checking = false;
  private announced = false;

  public ngDoCheck(): void {
    this.findInterruption();
    this.checking = true;
    this.announced = true;
  }

  /**
   * Call it for the first row of each pass. After an error in the first pass of
   * all, Angular leaves out `ngDoCheck` until a pass completes.
   */
  public startRows(): void {
    if (!this.announced) this.findInterruption();

    this.announced = false;
  }

  public ngAfterContentChecked(): void {
    this.unstyled?.styleCells();
    this.unstyled = undefined;
    this.interrupted = false;
    this.checking = false;
  }

  public ngOnInit(): void {
    // Keep this repeater for the body's lifetime. Replacing it when a
    // neighboring column changes would discard focused controls and drafts.
    this.componentRows = this.natStaticTemplate();
    this.container.createEmbeddedView(this.template).detach();
  }

  private findInterruption(): void {
    if (!this.checking) return;

    this.interrupted = true;
    this.unstyled = undefined;
  }
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells<TData extends RowData> {
  public readonly natStaticCells = input.required<readonly Row<TData>[]>();

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatStaticCells<TData>,
    _context: unknown
  ): _context is { $implicit: Row<TData>; rowIndex: number; body: StaticRow } {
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
  public readonly context: { $implicit?: object; rowIndex: number; body: NatStaticBody } = {
    rowIndex: 0,
    body: this
  };

  /** Custom cells of this row. A new row reaches them even when its other values match. */
  public readonly contents = new StaticContents(inject(Injector));

  private live = false;
  private bound?: { row: Row; plan: RowPlan | null };
  private mutable?: { plan: RowPlan; values: unknown[] | null; version: number };

  /** Refresh on any context change for callbacks and non-primitive plain fields. */
  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: RowPlan | null): TData | object | number {
    this.context.$implicit = row;
    this.context.rowIndex = index;
    const live = this.live;
    const known = this.updateContents(row as Row, plan);

    this.live = false;

    if (plan?.immutable === false) return this.compare(row, plan, known);

    if (this.mutable) this.mutable = undefined;

    return plan && !live ? row.original : { row };
  }

  /** Shows a sub-header instead of a row. An item of the body never changes from one to the other. */
  public bindSubHeader(subHeader: object): object {
    this.context.$implicit = subHeader;

    // Its template can read anything, so render it on every pass.
    return {};
  }

  /** Whether this row and plan are already bound. A new plan renders the row and binds its cells there. */
  private updateContents(row: Row, plan: RowPlan | null): boolean {
    const { bound } = this;

    if (bound?.row === row && bound.plan === plan) return true;

    if (plan && bound?.plan === plan) this.contents.update(row);

    this.bound = { row, plan };

    return false;
  }

  /**
   * A republished mutable row needs fresh accessor reads even if the record is
   * identical. Leave child signals attached between changes.
   */
  private compare<TData extends RowData>(row: Row<TData>, plan: RowPlan, known: boolean): number {
    if (this.mutable?.plan !== plan) this.mutable = { plan, values: null, version: 0 };

    // The same row returns the values it cached.
    if (!(known && this.mutable.values) && !comparePlainValues(row, plan.values, this.mutable, this.contents)) this.mutable.version++;

    return this.mutable.version;
  }

  public liveContext<T>(context: T): T {
    this.live = true;

    return context;
  }
}
