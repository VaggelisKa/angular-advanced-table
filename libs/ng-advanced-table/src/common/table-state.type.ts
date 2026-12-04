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

/**
 * Slices that decide which rows come back: sort order, search, column filters,
 * and the page. `NatTableSurface` binds them through `[(query)]`; in manual
 * mode these are what a server request needs.
 */
export type NatTableQueryState = {
  /** Active sort order; holds more than one entry when multi-sort is enabled. */
  readonly sorting: SortingState;
  /** Current global search query. */
  readonly globalFilter: string;
  /** Active column filters keyed by TanStack column id. */
  readonly columnFilters: ColumnFiltersState;
  /** Pagination cursor and page size. */
  readonly pagination: PaginationState;
};

/**
 * Slices that only change how the rows are shown: columns and selection.
 * `NatTableSurface` binds them through `[(state)]`.
 */
export type NatTableViewState = {
  /** Visibility map for hideable columns. */
  readonly columnVisibility: VisibilityState;
  /** Leaf-column order, restored when columns are unpinned. */
  readonly columnOrder: ColumnOrderState;
  /** Pinned column ids in the logical `start` and `end` zones (left and right in a left-to-right table). */
  readonly columnPinning: ColumnPinningState;
  /** Per-column pixel widths keyed by column id, set by interactive resizing. */
  readonly columnSizing: ColumnSizingState;
  /** Selected row ids keyed by `getRowId`, a string/number `row.id`, or the namespaced positional fallback. */
  readonly rowSelection: RowSelectionState;
};

/**
 * Full serializable state of a table: the query slices plus the view slices.
 * `NatTableSurface` seeds it from `initialState` and emits each changed slice
 * through its `*Change` outputs (`sortingChange`, `paginationChange`, ...).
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

/** Alias to NatTableUserState for UI component consumption. */
export type NatTableUiState = NatTableUserState;
