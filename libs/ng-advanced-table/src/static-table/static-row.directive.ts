import type { EmbeddedViewRef } from '@angular/core';
import { DestroyRef, Directive, Injector, TemplateRef, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { StyledFields } from './static-cell-style.util';
import { styleCells } from './static-cell-style.util';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { NatStaticScroll } from './static-scroll.directive';
import type { StaticTextWatch } from './static-text-watch';
import { StaticTexts } from './static-texts';

type RowTemplates = {
  /** Renders any cell. */
  readonly cells: TemplateRef<unknown>;
  readonly watch: StaticTextWatch;
  readonly scroll: NatStaticScroll;
  /** The previous row, while its cells still need their styles. */
  unstyled?: { styleCells(): void };
  readonly interrupted: boolean;
  startRows(): void;
};

/** Call it when the next item binds: the cells of the previous row exist by then. */
const stylePreviousRow = (templates: RowTemplates): void => {
  templates.unstyled?.styleCells();
  templates.unstyled = undefined;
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
  private readonly injector = inject(Injector);
  private template?: TemplateRef<unknown>;
  private view?: EmbeddedViewRef<unknown>;
  private context?: { $implicit: object; rowIndex: number; body: NatStaticRow };
  public values: unknown[] | null = null;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  /** Columns that the cells of the current view should be styled for, and those they are. */
  private fields?: StyledFields;
  private styled?: StyledFields;
  private detached = false;
  private group?: StaticContents;
  private texts?: StaticTexts;
  private scroll?: NatStaticScroll;
  private showCells?: () => void;

  public get contents(): StaticContents {
    return (this.group ??= new StaticContents(this.injector));
  }

  /**
   * Bind the current live row before Angular visits its embedded cells.
   * Passing the plan directly avoids two input signals per mounted row.
   */
  public bind<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, index: number, templates: RowTemplates): string {
    if (this.context) {
      this.context.$implicit = row;
      this.context.rowIndex = index;

      if (!plan && !this.previousPlan) return row.id;
    }

    this.scroll = templates.scroll;

    if (index === 0) templates.startRows();

    stylePreviousRow(templates);

    // This row may not have rendered its last plan.
    if (templates.interrupted) this.previousPlan = null;

    const immutable = plan?.immutable === true;
    // A value that is not text discards the fixed text slots. Do not skip it then.
    const unchanged =
      immutable && plan === this.previousPlan && Object.is(row.original, this.previousRecord) && (!plan.fixed || this.values !== null);
    const skip = unchanged || this.compareValues(row, plan, templates);

    const template = this.values === null ? templates.cells : this.text;

    if (template !== this.template || skip !== this.detached) this.updateView(row, index, template, skip);

    if (plan?.texts) this.showCells = (): void => this.updateView(row, index, templates.cells, false);

    const fixed = this.values && plan?.fixed;

    if (fixed && (fixed.fields !== this.styled || templates.interrupted) && (fixed.styled || this.styled)) {
      this.fields = fixed.fields;
      templates.unstyled = this;
    }

    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  /** Shows a sub-header instead of a row. An item of the body never changes from one to the other. */
  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>, templates: RowTemplates): null {
    if (this.context) this.context.$implicit = subHeader;

    // Before the app's template runs, because an error in it ends the pass.
    stylePreviousRow(templates);

    this.updateView(subHeader, 0, template, false);

    return null;
  }

  /** Runs once this pass has rendered the cells of this row. */
  public styleCells(): void {
    const { fields } = this;

    if (!fields) return;

    styleCells(this.container.element.nativeElement as Node, fields, this.styled);
    this.styled = fields;
  }

  // Keep editors and renderers alive until the row switches to fixed text.
  private updateView(row: object, index: number, template: TemplateRef<unknown>, skip: boolean): void {
    if (template !== this.template) {
      if (this.view) this.scroll?.replaceCells();

      // Angular updates query signals while inserting a view. Keep that
      // bookkeeping independent of the table's binding computation.
      this.view = untracked(() => {
        this.view?.destroy();
        this.context = template === this.text ? undefined : { $implicit: row, rowIndex: index, body: this };

        return this.container.createEmbeddedView(template, this.context);
      });
      this.template = template;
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

      // Plain values that stay in place need no new check, but the cells do.
      if (!plan?.fixed || plan.texts) this.values = null;
    }

    if (!plan?.fixed) return false;

    if (!plan.texts) return comparePlainValues(row, plan.values, this, this.container) && samePlan;

    if (!this.texts) {
      const texts = new StaticTexts(this, this.injector, templates.watch);

      this.texts = texts;
      this.injector.get(DestroyRef).onDestroy(() => texts.destroy());
    }

    return this.texts.compare(row as Row, plan);
  }

  /** Show what the callbacks of this row returned after a signal changed, without a pass over the table. */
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
