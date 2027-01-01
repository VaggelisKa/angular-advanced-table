import type { Injector, OnDestroy } from '@angular/core';
import { Directive, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTablePreparableCell } from '../common/preparable-cell.type';
import type { Column, Row } from '../common/table-features.type';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import type { StaticCellContext } from './static-cell-injector';
import { failedValue } from './static-cell.util';
import { StaticContentSource, unavailable } from './static-content-source';
import type { ColumnContent, StaticContentHost, StaticContentView } from './static-content-view';
import { ColumnContentView, ComponentView, createStaticContentView } from './static-content-view';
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
  private rendered?: { readonly cell: unknown; readonly context?: StaticCellContext; readonly content?: unknown };
  private view: StaticContentView | null = null;
  private columnView?: ColumnContentView;

  public bind<TData extends RowData>({ body, context, failed, field, row, value }: StaticCell<TData>): void {
    const { column, component, template } = field;

    if (!row || !body) this.prepare(column);
    else if (failed) this.bindView(null, undefined);
    else if (template ?? component) {
      this.bindView(template ?? component, template ? context : value);
      cellRecovered(row, column.id);
    } else this.bindCallback(row, column, body.contents);
  }

  private prepare<TData extends RowData>({ columnDef: { cell }, table }: Column<TData>): void {
    const content = (cell as Partial<NatTablePreparableCell<TData>> | undefined)?.ɵprepare?.(table);

    if (!content) return;

    this.rendered = { cell };
    this.view = untracked(() => new ComponentView(this.container, this.injector, content));
  }

  /** The cell's own pass refreshes this content, so it needs no effect. */
  private bindView(source: ColumnContent | null | undefined, value: unknown): void {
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

    // The row's effect may have run already, and an error elsewhere can end this pass, so render
    // now.
    // Removing content writes signals too, such as the app's queries inside a template.
    untracked(() => {
      if (this.columnView) this.clear();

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

  /** Reads the callback in the caller's reactive context. */
  public refresh(): void {
    const { bound } = this;

    if (!bound) return;

    const { row, column, contents } = bound;

    this.source ??= contents.sources?.find(row, column) ?? new StaticContentSource(row, column, this.injector);

    let content: unknown;

    try {
      content = this.source.read();
    } catch (error) {
      reportCellError(this, row, column.id, error);
      content = failedValue;
    }

    this.show(this.source, content);
  }

  /**
   * Renders outside the caller's reactive context. A cell that fails stays blank, so that the other
   * cells still update.
   */
  public show({ column, context, row }: StaticContentSource, content: unknown): void {
    const { rendered } = this;

    if (content === unavailable || (rendered?.context === context && Object.is(rendered.content, content))) return;

    // Like in `flexRender`, a replaced callback starts with new content.
    const { cell } = column.columnDef;
    const replaced = rendered?.cell !== cell;

    this.rendered = { cell, context, content };
    untracked(() => {
      try {
        const shown = content === failedValue ? null : content;

        if (replaced || !this.view?.update(shown, context)) {
          this.clear();
          this.view = createStaticContentView(this, shown, context);
        }

        if (content !== failedValue) cellRecovered(row, column.id);
      } catch (error) {
        reportCellError(this, row, column.id, error);
        this.clear();
      }
    });
  }

  private clear(): void {
    this.view = null;
    this.columnView = undefined;
    this.container.clear();
  }
}
