import type { RowData } from '@tanstack/angular-table';

import type { Column } from './table-features.type';

type NatTableSortDirection = 'asc' | 'desc' | false;

export type NatTableSortIndicatorContext<TData extends RowData = RowData> = {
  /** Alias for `sortState`, useful for `let-state` style template bindings. */
  readonly $implicit: NatTableSortDirection;
  readonly sortState: NatTableSortDirection;
  readonly ariaSort: 'ascending' | 'descending' | 'none';
  readonly column: Column<TData, unknown>;
  readonly label: string;
};
