import type { RowData } from '@tanstack/angular-table';

import type { Row, Table } from './table-features.type';

/**
 * One rendered sub-header group segment: the group value, the group's total
 * row count across the sorted and filtered dataset (pre-pagination), and the
 * first row of the segment on the current page.
 */
export type NatTableSubHeaderGroup<TData extends RowData = RowData> = {
  /** Value of the sub-header column shared by every row in the group. */
  readonly value: unknown;
  /** Rows in the group across the filtered dataset, ignoring pagination. */
  readonly rowCountValue: number;
  /** First row of the group segment on the current page. */
  readonly row: Row<TData>;
};

/** A sub-header among the rows of a body. Internal: no entry point exports it. */
export type NatTableSubHeaderItem<TData extends RowData = RowData> = {
  /** Stays the same while the group is on screen; see `identifySubHeaders`. */
  readonly id: symbol;
  readonly subHeader: NatTableSubHeaderGroup<TData>;
};

/** Sub-headers by the id of the row below them, in page order. Internal: no entry point exports it. */
export type NatTableSubHeaderItems<TData extends RowData = RowData> = ReadonlyMap<string, NatTableSubHeaderItem<TData>>;

/** Context passed to `ng-template[natTableSubHeader]`. */
export type NatTableSubHeaderTemplateContext<TData extends RowData = RowData> = {
  /** Alias for `value`, useful for `let-value` style template bindings. */
  readonly $implicit: unknown;
  /** Value of the sub-header column shared by every row in the group. */
  readonly value: unknown;
  /** Rows in the group across the filtered dataset, ignoring pagination. */
  readonly rowCountValue: number;
  /** First row of the group segment on the current page. */
  readonly row: Row<TData>;
  /** TanStack table instance for advanced reads. */
  readonly table: Table<TData>;
};
