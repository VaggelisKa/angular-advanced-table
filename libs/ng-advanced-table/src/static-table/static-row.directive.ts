import type { EmbeddedViewRef, TemplateRef } from '@angular/core';
import { DestroyRef, Directive, Injector, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { RowPlan, StaticField } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { bindCells, drawCells } from './static-cells';
import { StaticContents } from './static-contents';
import type { RowCells, RowContent, StaticCell, StaticCellTable, StaticRow } from './static-row-cell';
import { drawContent } from './static-row-cell';
import type { StaticTextWatch } from './static-text-watch';
import { StaticTexts } from './static-texts';

type RowTemplates = {
  readonly table: StaticCellTable;
  readonly cells: RowCells;
  readonly watch: StaticTextWatch;
  readonly interrupted: boolean;
};

/** Only a view that last rendered entirely as primitive text can skip a check. */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow implements StaticRow {
  private readonly container = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private view?: EmbeddedViewRef<unknown>;
  public row?: Row;
  public rowIndex = 0;
  /** For the template of a sub-header. */
  public $implicit?: object;
  public values: unknown[] | null = null;
  public cells: StaticCell[] = [];
  private previousRecord: unknown;
  /** `undefined` when an error may have kept the row from rendering it. */
  private previousPlan?: object | null;
  private detached = false;
  private group?: StaticContents;
  private texts?: StaticTexts;
  private showCells?: () => void;

  public get contents(): StaticContents {
    return (this.group ??= new StaticContents(this.injector));
  }

  /** Passing the plan directly avoids two input signals per mounted row. */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, templates: RowTemplates): string {
    this.row = row as Row;
    this.rowIndex = index;

    if (this.view && !plan && this.previousPlan === null) return row.id;

    if (templates.interrupted) this.previousPlan = undefined;

    const immutable = plan?.immutable === true;
    // Without values the row shows something other than text, so do not skip it.
    const unchanged = immutable && plan === this.previousPlan && Object.is(row.original, this.previousRecord) && this.values !== null;
    const skip = unchanged || this.compareValues(row, plan, templates);

    this.show(plan, templates, skip);

    if (plan?.texts) {
      this.showCells = (): void => {
        this.show(plan, templates, false);
        this.view?.detectChanges();
      };
    }

    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>): null {
    this.$implicit = subHeader;
    this.updateView(template, false);

    return null;
  }

  /** Whether the cells came from a server. Angular has to claim those. */
  private get isServed(): boolean {
    return !!(this.container.element.nativeElement as Comment).previousElementSibling;
  }

  private show(plan: RowPlan | null, templates: RowTemplates, skip: boolean): void {
    const { cells, container, values } = this;
    const { table } = templates;

    if (!this.view && plan && values?.length === plan.fields.length && (cells.length || !(table.isServer || this.isServed))) {
      if (skip) return;

      bindCells(container, plan.fields as readonly StaticField[], {
        body: this,
        table,
        drawn: drawCells(templates.cells, plan, values)
      });

      return;
    }

    this.updateView(templates.cells, skip);
  }

  private updateView(content: RowContent, skip: boolean): void {
    // Angular updates query signals while inserting a view, which must not reach the table's
    // binding computation.
    this.view ??= untracked(() => drawContent(content, this.container, this));

    if (skip !== this.detached) {
      if (skip) this.view.detach();
      else this.view.reattach();
      this.detached = skip;
    }
  }

  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, templates: RowTemplates): boolean {
    const samePlan = plan === this.previousPlan;

    if (!samePlan) {
      this.texts?.keep(plan);
      this.values = null;
    }

    if (!plan) return false;

    if (!plan.texts) return comparePlainValues(row, plan.values, this, this.container) && samePlan;

    if (!this.texts) {
      const texts = new StaticTexts(this, this.injector, templates.watch);

      this.texts = texts;
      this.injector.get(DestroyRef).onDestroy(() => texts.destroy());
    }

    return this.texts.compare(row as Row, plan);
  }

  public refreshText(): void {
    this.showCells?.();
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    this.previousRecord = undefined;

    return context;
  }
}
