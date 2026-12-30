import type { Injector, OnDestroy } from '@angular/core';
import { Directive, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import type { StaticCellContext } from './static-cell-injector';
import { failedValue } from './static-cell.util';
import { StaticContentSource, unavailable } from './static-content-source';
import type { ColumnContent, StaticContentHost, StaticContentView } from './static-content-view';
import { ColumnContentView, createStaticContentView } from './static-content-view';
import type { StaticContents } from './static-contents';
import type { StaticCell } from './static-row-cell';

type BoundCell = { row: Row; readonly column: Column<RowData>; readonly contents: StaticContents };

/** Like TanStack's `flexRender`, without an effect per cell. */
@Directive({ selector: 'ng-template[natStaticContent]', exportAs: 'natStaticContent' })
export class NatStaticContent implements OnDestroy, StaticContentHost {
  public readonly natStaticContent = input<unknown>();
  public readonly container = inject(ViewContainerRef);
  public readonly text = inject<TemplateRef<unknown>>(TemplateRef);

  public get injector(): Injector {
    return this.container.injector;
  }

  private bound?: BoundCell;
  // Replaced with each row: that costs less than a context signal per cell.
  private source?: StaticContentSource;
  private rendered?: { readonly context: StaticCellContext; readonly content: unknown };
  private view: StaticContentView | null = null;
  private columnView?: ColumnContentView;

  public bind<TData extends RowData>({ body, context, failed, field, row, value }: StaticCell<TData>): void {
    const { column, component, template } = field;

    if (failed) this.bindView(null, undefined);
    else if (template) this.bindView(template, context);
    else if (component) this.bindView(component, value);
    else this.bindCallback(row, column, body.contents);
  }

  /** The cell's own pass refreshes this content, so it needs no effect. */
  private bindView(source: ColumnContent | null, value: unknown): void {
    if (this.bound) {
      this.bound.contents.delete(this);
      this.bound = undefined;
      this.rendered = undefined;
    }

    untracked(() => {
      if (source && this.columnView?.source === source) {
        this.columnView.update(value);

        return;
      }

      this.clear();

      if (source) this.columnView = new ColumnContentView(this, source, value);
    });
  }

  private bindCallback<TData extends RowData>(row: Row<TData>, column: Column<TData>, contents: StaticContents): void {
    const { bound } = this;

    if (bound && (bound.row as unknown) === row && (bound.column as unknown) === column) return;

    this.bound = { row: row as unknown as Row, column: column as unknown as Column<RowData>, contents };
    this.source = undefined;

    // Like in `flexRender`, a replaced callback starts with new content.
    const replaced = !!bound && bound.column.columnDef.cell !== this.bound.column.columnDef.cell;

    // The row's effect may have run already, and an error elsewhere can end this pass, so render
    // now.
    // Removing content writes signals too, such as the app's queries inside a template.
    untracked(() => {
      if (replaced || this.columnView) this.clear();

      if (bound) contents.refresh();
      else contents.add(this);

      this.refresh();
    });
  }

  public ngOnDestroy(): void {
    this.bound?.contents.delete(this);
  }

  public setRow(row: Row): void {
    if (this.bound) this.bound.row = row;

    this.source = undefined;
  }

  /**
   * Reads the callback in the caller's reactive context and renders outside it. A cell that fails
   * stays blank, so that the other cells still update.
   */
  public refresh(): void {
    const { bound } = this;

    if (!bound) return;

    const { row, column, contents } = bound;

    this.source ??= contents.sources?.find(row, column) ?? new StaticContentSource(row, column, this.injector);

    const { context } = this.source;
    const { rendered } = this;
    let content: unknown;

    try {
      content = this.source.read();
    } catch (error) {
      this.report(error);
      content = failedValue;
    }

    if (content === unavailable) return;

    if (rendered?.context === context && Object.is(rendered.content, content)) return;

    this.rendered = { context, content };
    untracked(() => {
      try {
        const shown = content === failedValue ? null : content;

        if (!this.view?.update(shown, context)) {
          this.clear();
          this.view = createStaticContentView(this, shown, context);
        }

        if (content !== failedValue) cellRecovered(row, column.id);
      } catch (error) {
        this.report(error);
        this.clear();
      }
    });
  }

  private report(error: unknown): void {
    if (this.bound) reportCellError(this, this.bound.row, this.bound.column.id, error);
  }

  private clear(): void {
    this.view = null;
    this.columnView = undefined;
    this.container.clear();
  }
}
