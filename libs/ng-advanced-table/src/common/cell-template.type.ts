import type { RowData } from '@tanstack/angular-table';

import type { Cell, Column, Row, Table } from './table-features.type';

/**
 * An alias owned by the library, so that template code keeps one name across TanStack Table major
 * versions.
 */
export type NatTableRow<TData extends RowData = RowData> = Row<TData>;

export type NatTableColumn<TData extends RowData = RowData, TValue = unknown> = Column<TData, TValue>;

export type NatTableCellRef<TData extends RowData = RowData, TValue = unknown> = Cell<TData, TValue>;

export type NatTableCellTemplateRenderer = 'table' | 'list';

/**
 * `TValue` is the column's value type when `natTableCellOf` binds columns declared with
 * `natTableColumns`, otherwise `unknown`.
 */
export type NatTableCellTemplateContext<TData extends RowData = RowData, TValue = unknown> = {
  /** Alias for `value`, useful for `let-value` style template bindings. */
  readonly $implicit: TValue;
  readonly value: TValue;
  /** `row.original` is the consumer's row object. */
  readonly row: NatTableRow<TData>;
  readonly column: NatTableColumn<TData, TValue>;
  readonly cell: NatTableCellRef<TData, TValue>;
  /** Zero-based logical row index: the position on the current page, or in the whole dataset under remote windowing. */
  readonly rowIndex: number;
  readonly renderer: NatTableCellTemplateRenderer;
  readonly table: Table<TData>;
};
