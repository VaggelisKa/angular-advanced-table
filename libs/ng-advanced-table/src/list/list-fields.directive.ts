import { Directive, Injector, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import { hasDefaultCell, isPlainValue } from '../static-table/static-cell.util';
import type { StaticContentSource } from '../static-table/static-content-source';
import { StaticTextSources } from '../static-table/static-content-source';
import { StaticContents } from '../static-table/static-contents';

type PlainCellValue = { toString?(): string } | null | undefined;

/** The callbacks of one item. */
@Directive({ selector: '.list-item-fields', exportAs: 'natListFields' })
export class NatListFields {
  public readonly injector = inject(Injector);
  public readonly contents = new StaticContents(this.injector);
  private readonly sources = new StaticTextSources(this.injector);
  private row?: object;
  private columns?: object;

  public constructor() {
    // A field that shows more than text must not call its callback a second time.
    this.contents.sources = { find: (row, column): StaticContentSource => this.sources.get(row, column) };
  }

  /** Returns the columns, so that the item can call it before its fields bind. */
  public bind<TData extends RowData>(row: Row<TData>, columns: readonly Column<TData>[]): readonly Column<TData>[] {
    if (row === this.row && columns === this.columns) return columns;

    this.row = row;
    this.columns = columns;
    this.sources.keep(new Set(columns as readonly Column<RowData>[]));
    // The effect of the contents runs before the fields bind, and must not call them for the old record.
    this.contents.update(row as Row);

    return columns;
  }

  /**
   * `null` when the field needs more than a text node. `isBoxed` text does: only an element of its
   * own lets it shrink in the `flow` layout. The spaces come from here, because an empty value must
   * leave its element `:empty`, and a renderer's content has none in front.
   */
  public readText<TData extends RowData>(row: Row<TData>, column: Column<TData>, template: unknown, isBoxed: boolean): string | null {
    try {
      if (template) {
        // The record may change in place until the callback shows again.
        this.sources.delete(column as Column<RowData>);
        // Only to find out whether the accessor throws, because the template would end the whole pass.
        row.getValue(column.id);
        cellRecovered(row, column.id);
      }

      if (template || isBoxed) return null;

      const content = hasDefaultCell(column)
        ? (row.getValue<PlainCellValue>(column.id) ?? (column.table.options.renderFallbackValue as PlainCellValue))?.toString?.()
        : this.sources.get(row as Row, column as Column<RowData>).read();
      const isEmpty = content === null || content === undefined;

      // Anything else can still fail when the field renders it.
      if (!isEmpty && !isPlainValue(content)) return null;

      cellRecovered(row, column.id);

      return isEmpty ? '' : ` ${content} `;
    } catch (error) {
      reportCellError(this, row, column.id, error);

      return '';
    }
  }
}
