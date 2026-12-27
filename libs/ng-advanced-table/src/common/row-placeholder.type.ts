import type { RowData } from '@tanstack/angular-table';

import type { Column, Table } from './table-features.type';

/**
 * Rendered once per visible column cell of a row slot the table does not hold under remote
 * windowing (`remoteRowCount`).
 */
export type NatTableRowPlaceholderTemplateContext<TData extends RowData = RowData> = {
  /** Alias for `logicalIndex`, useful for `let-logicalIndex` style template bindings. */
  readonly $implicit: number;
  /** Zero-based absolute logical row index of the unfetched slot. */
  readonly logicalIndex: number;
  readonly column: Column<TData, unknown>;
  readonly table: Table<TData>;
};
