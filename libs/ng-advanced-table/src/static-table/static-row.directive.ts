import type { EmbeddedViewRef, OnDestroy } from '@angular/core';
import { Directive, Injector, TemplateRef, ViewContainerRef, inject, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { SharedTextKind } from './static-body.component';
import type { PlainValue, RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { NatStaticScroll } from './static-scroll.directive';
import type { StaticTextWatch } from './static-text-watch';
import { StaticTexts } from './static-texts';

/** `cells` renders any cell. The others render a row of fixed text. */
type RowTemplates = Readonly<Record<'cells' | SharedTextKind, TemplateRef<unknown>>> & {
  readonly watch: StaticTextWatch;
  readonly scroll: NatStaticScroll;
};

/**
 * One embedded view per keyed row. Keep its cells in the table's style scope
 * and leave the row itself (selection, activation and order) live. Only a
 * view that last rendered entirely as primitive text can skip a check.
 */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow implements OnDestroy {
  private readonly container = inject(ViewContainerRef);
  private readonly text = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private template?: TemplateRef<unknown>;
  private view?: EmbeddedViewRef<unknown>;
  private context?: { $implicit: Row; rowIndex: number; body: NatStaticRow };
  public values: PlainValue[] | null = null;
  private previousRecord: unknown;
  private previousPlan: object | null = null;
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
      this.context.$implicit = row as Row;
      this.context.rowIndex = index;

      if (!plan && !this.previousPlan) return row.id;
    }

    this.scroll = templates.scroll;

    const immutable = plan?.immutable === true;
    const unchanged = immutable && this.canReuse(plan, row.original);
    const skip = unchanged || this.compareValues(row, plan, templates);

    this.updateView(row as Row, index, this.selectTemplate(plan, templates), skip);

    if (plan?.texts) this.showCells = (): void => this.updateView(row as Row, index, templates.cells, false);

    this.previousPlan = plan;
    this.previousRecord = immutable ? row.original : undefined;

    return row.id;
  }

  public ngOnDestroy(): void {
    this.texts?.keep(null);
  }

  private canReuse(plan: RowPlan, record: unknown): boolean {
    // A throwing getter can discard the fixed text slots while the previous
    // record still matches. Rebuild those slots before skipping a check.
    return plan === this.previousPlan && Object.is(record, this.previousRecord) && (!plan.fixed || this.values !== null);
  }

  private selectTemplate(plan: RowPlan | null, templates: RowTemplates): TemplateRef<unknown> {
    if (this.values === null || !plan?.fixed) return templates.cells;

    const { styled, limited } = plan.fixed;

    if (!limited) return styled ? templates.bareStyled : templates.bare;

    return styled ? templates.styled : this.text;
  }

  // Keep editors and renderers alive until the row switches to fixed text.
  private updateView(row: Row, index: number, template: TemplateRef<unknown>, skip: boolean): void {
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
      this.detached = false;
    }

    if (skip !== this.detached) {
      if (skip) this.view?.detach();
      else this.view?.reattach();
      this.detached = skip;
    }
  }

  private compareValues<TData extends RowData>(row: Row<TData>, plan: RowPlan | null, templates: RowTemplates): boolean {
    if (plan !== this.previousPlan) {
      this.texts?.keep(plan);
      this.values = null;
    }

    if (!plan?.fixed) return false;

    if (!plan.texts) return comparePlainValues(row, plan.values, this);

    this.texts ??= new StaticTexts(this, this.injector, templates.watch);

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
