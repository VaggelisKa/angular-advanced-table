import type { EmbeddedViewRef } from '@angular/core';
import { DestroyRef, Directive, Injector, TemplateRef, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { StyledFields } from './static-cell-style.util';
import { styleCells } from './static-cell-style.util';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { RowCells, RowContent, StaticRow } from './static-row-cell';
import { drawContent } from './static-row-cell';
import type { NatStaticScroll } from './static-scroll.directive';
import type { StaticTextWatch } from './static-text-watch';
import { StaticTexts } from './static-texts';

type RowTemplates = {
  readonly cells: RowCells;
  readonly watch: StaticTextWatch;
  readonly scroll: NatStaticScroll | null;
  unstyled?: { styleCells(): void };
  readonly interrupted: boolean;
};

/** Runs when the next item binds, because the cells of the previous row exist by then. */
const stylePreviousRow = (templates: RowTemplates): void => {
  templates.unstyled?.styleCells();
  templates.unstyled = undefined;
};

/** Only a view that last rendered entirely as primitive text can skip a check. */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow implements StaticRow {
  private readonly container = inject(ViewContainerRef);
  private readonly text = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private content?: RowContent;
  private view?: EmbeddedViewRef<unknown>;
  public row?: Row;
  public rowIndex = 0;
  /** For the template of a sub-header. */
  public $implicit?: object;
  public values: unknown[] | null = null;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private fields?: StyledFields;
  private styled?: StyledFields;
  private detached = false;
  private group?: StaticContents;
  private texts?: StaticTexts;
  private scroll?: NatStaticScroll | null;
  private showCells?: () => void;

  public get contents(): StaticContents {
    return (this.group ??= new StaticContents(this.injector));
  }

  /** Passing the plan directly avoids two input signals per mounted row. */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, templates: RowTemplates): string {
    this.row = row as Row;
    this.rowIndex = index;

    if (this.content === templates.cells && !plan && !this.previousPlan) return row.id;

    this.scroll = templates.scroll;

    stylePreviousRow(templates);

    // This row may not have rendered its last plan.
    if (templates.interrupted) this.previousPlan = null;

    const immutable = plan?.immutable === true;
    // Without values the row shows something other than text, so do not skip it.
    const unchanged = immutable && plan === this.previousPlan && Object.is(row.original, this.previousRecord) && this.values !== null;
    const skip = unchanged || this.compareValues(row, plan, templates);

    const fixed = this.values && plan?.fixed;
    const content = fixed ? this.text : templates.cells;

    if (content !== this.content || skip !== this.detached) this.updateView(content, skip);

    if (plan?.texts) {
      this.showCells = (): void => {
        this.updateView(templates.cells, false);
        this.view?.detectChanges();
      };
    }

    if (fixed && (fixed.fields !== this.styled || templates.interrupted) && (fixed.styled || this.styled)) {
      this.fields = fixed.fields;
      templates.unstyled = this;
    }

    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>, templates: RowTemplates): null {
    this.$implicit = subHeader;

    // Before the app's template runs, because an error in it ends the pass.
    stylePreviousRow(templates);

    this.updateView(template, false);

    return null;
  }

  public styleCells(): void {
    const { fields } = this;

    if (!fields) return;

    styleCells(this.container.element.nativeElement as Node, fields, this.styled);
    this.styled = fields;
  }

  // Keep editors and renderers alive until the row switches to fixed text.
  private updateView(content: RowContent, skip: boolean): void {
    if (content !== this.content) {
      if (this.view) this.scroll?.replaceCells();

      // Angular updates query signals while inserting a view, which must not reach the table's
      // binding computation.
      this.view = untracked(() => {
        this.view?.destroy();

        return drawContent(content, this.container, this);
      });
      this.content = content;
      this.fields = undefined;
      this.styled = undefined;
      this.detached = false;
    }

    if (skip !== this.detached) {
      if (skip) this.view?.detach();
      else this.view?.reattach();
      this.detached = skip;
    }
  }

  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, templates: RowTemplates): boolean {
    const samePlan = plan === this.previousPlan;

    if (!samePlan) {
      this.texts?.keep(plan);

      if (!plan || plan.texts) this.values = null;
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
    if (this.values) this.view?.detectChanges();
    else this.showCells?.();
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    this.previousRecord = undefined;

    return context;
  }
}
