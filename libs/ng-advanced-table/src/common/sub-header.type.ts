import type { RowData } from '@tanstack/angular-table';

import type { Row, Table } from './table-features.type';

export type NatTableSubHeaderGroup<TData extends RowData = RowData> = {
  readonly value: unknown;
  /** Rows in the group across the filtered dataset, ignoring pagination. */
  readonly rowCountValue: number;
  /** First row of the group segment on the current page. */
  readonly row: Row<TData>;
};

/** Internal: no entry point exports it. */
export type NatTableSubHeaderItem<TData extends RowData = RowData> = {
  /** Stays the same while the group is on screen; see `identifySubHeaders`. */
  readonly id: symbol;
  readonly subHeader: NatTableSubHeaderGroup<TData>;
};

/** By the id of the row below them, in page order. Internal: no entry point exports it. */
export type NatTableSubHeaderItems<TData extends RowData = RowData> = ReadonlyMap<string, NatTableSubHeaderItem<TData>>;

export type NatTableSubHeaderTemplateContext<TData extends RowData = RowData> = {
  /** Alias for `value`, useful for `let-value` style template bindings. */
  readonly $implicit: unknown;
  readonly value: unknown;
  /** Rows in the group across the filtered dataset, ignoring pagination. */
  readonly rowCountValue: number;
  /** First row of the group segment on the current page. */
  readonly row: Row<TData>;
  readonly table: Table<TData>;
};
