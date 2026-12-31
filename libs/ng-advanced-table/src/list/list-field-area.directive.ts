import { Directive, Injector, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import { hasDefaultCell, isPlainValue } from '../static-table/static-cell.util';
import { StaticContentSource } from '../static-table/static-content-source';

type PlainCellValue = { toString?(): string } | null | undefined;

/**
 * Consumers position fields via `--nat-list-item-areas`. In the `flow` item layout this also writes
 * the consumer's `--nat-list-field-width-<column-id>` token to the `--sys-*` bridge that the
 * flex-basis rule reads.
 */
@Directive({
  selector: '[natListFieldArea]',
  exportAs: 'natListFieldArea',
  host: {
    '[style.grid-area]': 'natListFieldArea()',
    '[style.--sys-nat-table-list-field-width]': 'natListFieldWidth()'
  }
})
export class NatListFieldArea {
  public readonly natListFieldArea = input.required<string>();
  /** `null` in the `grid` layout. */
  public readonly natListFieldWidth = input<string | null>(null);
  public readonly injector = inject(Injector);
  /** Of a field that shows more than text. */
  public source?: StaticContentSource;

  /**
   * `null` when the field needs more than a text node. `isBoxed` text does: only an element of its
   * own lets it shrink in the `flow` layout. The spaces come from here, because an empty value must
   * leave its element `:empty`, and a renderer's content has none in front.
   */
  public readText<TData extends RowData>(row: Row<TData>, column: Column<TData>, template: unknown, isBoxed: boolean): string | null {
    try {
      let content: unknown;

      if (template) {
        // The record may change in place until the callback shows again.
        this.source = undefined;
        // Only to find out whether the accessor throws, because the template would end the whole pass.
        row.getValue(column.id);
      } else if (!isBoxed && hasDefaultCell(column)) {
        content = row.renderValue<PlainCellValue>(column.id)?.toString?.();
      } else {
        if ((this.source?.row as unknown) !== row || (this.source?.column as unknown) !== column) {
          this.source = new StaticContentSource(row as unknown as Row, column as unknown as Column<RowData>, this.injector);
        }

        content = this.source?.read();

        // Anything else can still fail when the field renders it.
        if (!isPlainValue(content ?? '')) return null;
      }

      cellRecovered(row, column.id);

      if (template || isBoxed) return null;

      return content === null || content === undefined ? '' : ` ${content as string} `;
    } catch (error) {
      reportCellError(this, row, column.id, error);

      return '';
    }
  }
}
