import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  PaginationState,
  RowSelectionState,
  SortingState
} from '@tanstack/angular-table';

import type { VisibilityState } from './table-features.type';

/** `NatTableSurface` binds them through `[(query)]`. In manual mode these are what a server request needs. */
export type NatTableQueryState = {
  readonly sorting: SortingState;
  readonly globalFilter: string;
  readonly columnFilters: ColumnFiltersState;
  readonly pagination: PaginationState;
};

/** `NatTableSurface` binds them through `[(state)]`. */
export type NatTableViewState = {
  readonly columnVisibility: VisibilityState;
  /** Restored when columns are unpinned. */
  readonly columnOrder: ColumnOrderState;
  /** Column ids in the logical `start` and `end` zones (left and right in a left-to-right table). */
  readonly columnPinning: ColumnPinningState;
  /** Pixel widths keyed by column id. */
  readonly columnSizing: ColumnSizingState;
  /** Keyed by `getRowId`, a string/number `row.id`, or the namespaced positional fallback. */
  readonly rowSelection: RowSelectionState;
};

/**
 * The full serializable state of a table. `NatTableSurface` seeds it from `initialState` and emits
 * each changed slice through its `*Change` outputs (`sortingChange`, `paginationChange`, ...).
 */
export type NatTableUserState = {
  readonly [K in keyof (NatTableQueryState & NatTableViewState)]: (NatTableQueryState & NatTableViewState)[K];
};

export type NatTableMode = 'auto' | 'manual';

export type NatTableModeConfiguration = {
  readonly pagination?: NatTableMode;
  readonly sorting?: NatTableMode;
  readonly filtering?: NatTableMode;
};

export type NatTableUiState = NatTableUserState;
