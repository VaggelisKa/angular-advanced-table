import type { Signal } from '@angular/core';

import type {
  ColumnFiltersState,
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  PaginationState,
  RowData,
  RowSelectionState,
  SortingState,
  Updater
} from '@tanstack/angular-table';

import type { CellContext, Column, NatTableValueComponent, Row, Table, VisibilityState } from 'ng-advanced-table';

/**
 * Published entry points must expose their own public types, so that package declarations do not
 * reference this private library.
 */
export type NatTableUserState = {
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

type NatTableCellTone = 'positive' | 'negative' | 'neutral' | 'warning';

type NatTableSortDirection = 'asc' | 'desc' | false;

export type NatTableSortIndicatorContext<TData extends RowData = RowData> = {
  readonly $implicit: NatTableSortDirection;
  readonly sortState: NatTableSortDirection;
  readonly ariaSort: 'ascending' | 'descending' | 'none';
  readonly column: Column<TData, unknown>;
  readonly label: string;
};

type NatTableColumnExportValue = unknown;

type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  readonly row: Row<TData>;
  readonly column: Column<TData, TValue>;
  readonly value: TValue;
};

type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  readonly enabled?: boolean;
  readonly header?: string;
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => NatTableColumnExportValue;
};

export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  readonly label?: string;
  readonly hiddenHeaderLabel?: string;
  readonly align?: 'start' | 'end';
  readonly rowHeader?: boolean;
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  readonly reorderable?: boolean;
  readonly rowActivation?: boolean;
  readonly cellTone?: (context: CellContext<TData, TValue>) => NatTableCellTone | null;
  readonly cellHeight?: number | string;
  readonly cellMaxLines?: number;
  readonly headerSize?: number | string;
  readonly headerMinSize?: number | string;
  readonly headerMaxSize?: number | string;
  readonly export?: NatTableColumnExportOptions<TData, TValue>;
};

export type NatTableRenderMetricsController<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  readonly localeId?: Signal<string>;
  patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void;
};

export type NatTableUiController<TData extends RowData = RowData> = {
  readonly table: Table<TData>;
  /**
   * Applies pending state to `table` now. A companion that writes state from an effect calls it
   * before reading `table.atoms`, since the renderer otherwise applies changes only in its own
   * change-detection pass.
   */
  flushTableOptions?(): void;
  enableGlobalFilter(): boolean;
  enablePagination(): boolean;
  patchState(
    updaters: Partial<{
      [K in keyof NatTableUserState]: Updater<NatTableUserState[K]>;
    }>
  ): void;
  readonly tableElementId: Signal<string>;
  readonly tableScrollContainer?: Signal<HTMLElement | null>;
  readonly localeId?: Signal<string>;
};
