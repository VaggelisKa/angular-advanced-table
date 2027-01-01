import type { EmbeddedViewRef, TemplateRef } from '@angular/core';
import { DestroyRef, Directive, Injector, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { RowPlan, StaticField } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { bindCells } from './static-cells';
import { StaticContents } from './static-contents';
import type { StaticCell, StaticCellTable, StaticRow } from './static-row-cell';
import type { StaticTextWatch } from './static-text-watch';
import { StaticTexts } from './static-texts';

type RowTemplates = StaticCellTable & {
  readonly cells: TemplateRef<unknown>;
  readonly watch: StaticTextWatch;
  readonly interrupted: boolean;
};

/** Only a view that last rendered entirely as primitive text can skip a check. */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow {
  private readonly container = inject(ViewContainerRef);
  private readonly injector = inject(Injector);
  private view?: EmbeddedViewRef<unknown>;
  private context?: { $implicit: object; rowIndex: number; body: NatStaticRow };
  public values: unknown[] | null = null;
  public cells: StaticCell[] = [];
  public fixed?: RowPlan['fixed'];
  public isCopied = false;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private detached = false;
  private group?: StaticContents;
  private texts?: StaticTexts;
  private showCells?: () => void;

  public get contents(): StaticContents {
    return (this.group ??= new StaticContents(this.injector));
  }

  /** Passing the plan directly avoids two input signals per mounted row. */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, templates: RowTemplates): string {
    if (this.context) {
      this.context.$implicit = row;
      this.context.rowIndex = index;

      if (!plan && !this.previousPlan) return row.id;
    }

    // This row may not have rendered its last plan.
    if (templates.interrupted) this.previousPlan = null;

    const immutable = plan?.immutable === true;
    // Without values the row shows something other than text, so do not skip it.
    const unchanged = immutable && plan === this.previousPlan && Object.is(row.original, this.previousRecord) && this.values !== null;
    const skip = unchanged || this.compareValues(row, plan, templates);

    this.show(row as Row, index, plan, templates, skip);

    if (plan?.texts) {
      this.showCells = (): void => {
        this.show(row as Row, index, plan, templates, false);
        this.view?.detectChanges();
      };
    }

    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>): null {
    if (this.context) this.context.$implicit = subHeader;

    this.updateView(subHeader, 0, template, false);

    return null;
  }

  private show(row: Row, index: number, plan: RowPlan | null, templates: RowTemplates, skip: boolean): void {
    const { container, values } = this;
    const { isServer, scroll } = templates;
    const fixed = values && plan?.fixed;

    if (!fixed !== !this.fixed && this.cells.length) {
      scroll?.replaceCells();
      untracked(() => {
        this.view?.destroy();

        for (const cell of this.cells) cell.clear();
      });
      this.view = undefined;
      this.cells = [];
      this.isCopied = false;
    }

    this.fixed = fixed;

    if (
      !this.view &&
      values &&
      plan &&
      (scroll ? fixed : values.length === plan.fields.length) &&
      // Angular claims the cells that came from a server.
      (this.cells.length || !(isServer || (container.element.nativeElement as Comment).previousElementSibling))
    ) {
      if (skip) return;

      // Copying cells is faster than letting Angular draw every one.
      plan.drawn ??= untracked(() => {
        const body: Pick<StaticRow, 'cells' | 'values'> = { values, cells: [] };
        const view = templates.cells.createEmbeddedView({ $implicit: row, rowIndex: index, body });

        view.detectChanges();
        view.destroy();

        return body.cells.map(({ element }) => element as Element);
      });
      this.isCopied = true;
      bindCells(container, row, index, plan.fields as readonly StaticField[], { body: this, table: templates, drawn: plan.drawn });

      return;
    }

    this.updateView(row, index, templates.cells, skip);
  }

  private updateView(row: object, index: number, template: TemplateRef<unknown>, skip: boolean): void {
    if (!this.view) {
      this.context = { $implicit: row, rowIndex: index, body: this };
      this.detached = false;
      // Angular updates query signals while inserting a view, which must not reach the table's
      // binding computation.
      this.view = untracked(() => this.container.createEmbeddedView(template, this.context));
    }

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
