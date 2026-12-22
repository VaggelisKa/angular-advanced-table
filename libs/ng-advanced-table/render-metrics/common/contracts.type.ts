import type { Signal } from '@angular/core';

import type {
  CellData,
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
  TableFeatures,
  Updater
} from '@tanstack/angular-table';

import type { CellContext, Column, NatTableValueComponent, Row, Table, VisibilityState } from 'ng-advanced-table';

/**
 * Serializable table-state shape expected by the render-metrics helpers.
 *
 * The contract mirrors the slices the filter helper may patch, including
 * column ordering and pinning.
 */
export type NatTableRenderMetricsState = {
  readonly sorting: SortingState;
  readonly globalFilter: string;
  readonly columnFilters: ColumnFiltersState;
  readonly columnVisibility: VisibilityState;
  readonly columnOrder: ColumnOrderState;
  readonly columnPinning: ColumnPinningState;
  readonly columnSizing: ColumnSizingState;
  readonly rowSelection: RowSelectionState;
  readonly pagination: PaginationState;
};

/**
 * Minimal controller contract required by the render-metrics helpers.
 *
 * This keeps the utils package structurally compatible with `NatGrid` or any
 * custom wrapper that exposes the same `table` instance and `patchState(...)`
 * behavior.
 */
export type NatTableRenderMetricsController<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  /** Locale id used by generated render-metrics labels, when available. */
  readonly localeId?: Signal<string>;
  patchState(
    updaters: Partial<{
      [K in keyof NatTableRenderMetricsState]: Updater<NatTableRenderMetricsState[K]>;
    }>
  ): void;
};

/** Event payload consumed by `NatTableRenderMetricsStore.record(...)`. */
export type NatTableRenderMetricsEvent = {
  /** Stable row identifier emitted by the table. */
  readonly rowId: string;
  /** Render-cycle token used to group timings from the same paint. */
  readonly renderToken: number;
  /** Elapsed render duration for the row, in milliseconds. */
  readonly durationMs: number;
};

/** Value returned by table export metadata before format-specific normalization. */
type NatTableColumnExportValue = unknown;

/** Context passed to column export value callbacks. */
type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  /** Row being exported. */
  readonly row: Row<TData>;
  /** Column being exported. */
  readonly column: Column<TData, TValue>;
  /** Raw value resolved from the row and column before export-specific normalization. */
  readonly value: TValue;
};

/** Export behavior attached to a table column definition. */
type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  /** Whether the column participates in table export. Accessor columns opt in by default. */
  readonly enabled?: boolean;
  /** Header text used by export formats. Defaults to column labels and identifiers. */
  readonly header?: string;
  /** Maps a row/column value into an export value. Defaults to the raw accessor value. */
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => NatTableColumnExportValue;
};

/**
 * Column metadata shape shared by the render-metrics helpers when augmenting
 * TanStack column definitions. This mirrors the workspace's internal contract
 * without exposing a private package to consumers.
 */
export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessible label used by companion controls when the header is not a string. */
  readonly label?: string;
  /** Visually hidden header label for utility columns where a visible title would be redundant. */
  readonly hiddenHeaderLabel?: string;
  /** Horizontal alignment for header and body cells in the column. */
  readonly align?: 'start' | 'end';
  /** Marks the body cell for this column as the row header announced by screen readers. */
  readonly rowHeader?: boolean;
  /** Static table only. Bind the accessor to a component's unaliased `value` signal input. */
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  /** Per-column override for the reorder surface enabler (drag, keyboard, Move buttons). When unset, falls back to the surface `enableReordering`: surface on → reorderable unless set to `false`; surface off → not reorderable unless set to `true`. Setting `false` only blocks grabbing this column; a neighbor reordered past it can still displace it. */
  readonly reorderable?: boolean;
  /** Set to `false` to exclude the column's body cells from row activation (see core `NatTableColumnMeta`). */
  readonly rowActivation?: boolean;
  /** Optional callback that maps a cell to a semantic tone. */
  readonly cellTone?: (context: CellContext<TData, TValue>) => 'positive' | 'negative' | 'neutral' | 'warning' | null;
  /** Optional body-cell height in pixels or any CSS length. Does not affect header cells. */
  readonly cellHeight?: number | string;
  /**
   * Maximum body-cell content lines before truncation. Defaults to 2; set to `Infinity` to disable.
   * Invalid explicit values fall back to 2 lines.
   */
  readonly cellMaxLines?: number;
  /** Optional header-only width in pixels. Does not affect body cells. */
  readonly headerSize?: number | string;
  /** Optional header-only minimum width in pixels. Does not affect body cells. */
  readonly headerMinSize?: number | string;
  /** Optional header-only maximum width in pixels. Does not affect body cells. */
  readonly headerMaxSize?: number | string;
  /** Optional table export behavior for this column. */
  readonly export?: NatTableColumnExportOptions<TData, TValue>;
};

// TFeatures is unused but must match TanStack's v9 meta signatures to merge.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/table-core' {
  // Module augmentation requires an interface; the empty body merges our metadata into ColumnMeta.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-empty-interface
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData
  > extends NatTableColumnMeta<TData, TValue> {}
}
/* eslint-enable @typescript-eslint/no-unused-vars */
