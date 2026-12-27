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
 * Structurally compatible with `NatGrid` or any custom wrapper that exposes the same `table`
 * instance and `patchState(...)` behavior.
 */
export type NatTableRenderMetricsController<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  readonly localeId?: Signal<string>;
  patchState(
    updaters: Partial<{
      [K in keyof NatTableRenderMetricsState]: Updater<NatTableRenderMetricsState[K]>;
    }>
  ): void;
};

export type NatTableRenderMetricsEvent = {
  readonly rowId: string;
  /** Groups timings from the same paint. */
  readonly renderToken: number;
  readonly durationMs: number;
};

type NatTableColumnExportValue = unknown;

type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  readonly row: Row<TData>;
  readonly column: Column<TData, TValue>;
  readonly value: TValue;
};

type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessor columns opt in by default. */
  readonly enabled?: boolean;
  /** Defaults to column labels and identifiers. */
  readonly header?: string;
  /** Defaults to the raw accessor value. */
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => NatTableColumnExportValue;
};

/** Mirrors the core contract without exposing a private package to consumers. */
export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessible label used by companion controls when the header is not a string. */
  readonly label?: string;
  /** Visually hidden header label for utility columns where a visible title would be redundant. */
  readonly hiddenHeaderLabel?: string;
  readonly align?: 'start' | 'end';
  /** Marks the body cell for this column as the row header announced by screen readers. */
  readonly rowHeader?: boolean;
  /** Static table only. Bind the accessor to a component's unaliased `value` signal input. */
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  /**
   * Overrides the surface `enableReordering` for this column (drag, keyboard and Move buttons).
   * `false` only blocks grabbing this column; a neighbor reordered past it can still displace it.
   */
  readonly reorderable?: boolean;
  /**
   * Set to `false` to exclude the column's body cells from row activation (see core
   * `NatTableColumnMeta`). Defaults to `true`.
   */
  readonly rowActivation?: boolean;
  readonly cellTone?: (context: CellContext<TData, TValue>) => 'positive' | 'negative' | 'neutral' | 'warning' | null;
  /** Pixels or any CSS length. Does not affect header cells. */
  readonly cellHeight?: number | string;
  /** Defaults to 2. `Infinity` disables truncation, and invalid values fall back to 2. */
  readonly cellMaxLines?: number;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerSize?: number | string;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerMinSize?: number | string;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerMaxSize?: number | string;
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
