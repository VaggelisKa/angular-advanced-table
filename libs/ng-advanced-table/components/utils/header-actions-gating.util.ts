import type { RowData, SortingState } from '@tanstack/angular-table';

import type { Column, NatTableColumnMoveDirection, Table } from 'ng-advanced-table';
import { stripNatTableSubHeaderSorting } from 'ng-advanced-table';

import type { NatTableHeaderMenuOptions } from '../common/header-menu.type';

// A column resolves `columnDef.<flag> ?? surface.<enabler> ?? false`, then AND's TanStack's own
// `getCanSort()`/`getCanPin()`, which contribute the accessor/leaf safety checks.

/**
 * The active sub-header column is never sortable: its forced primary sort is hidden, so a sort
 * button on it would toggle state with no visible effect.
 */
export const canSortColumn = (
  column: Column<RowData, unknown>,
  surfaceSortingEnabled: boolean | undefined,
  enableSortActions: boolean,
  subHeaderColumnId: string | null = null
): boolean =>
  enableSortActions &&
  column.id !== subHeaderColumnId &&
  (column.columnDef.enableSorting ?? surfaceSortingEnabled ?? false) &&
  column.getCanSort();

export const canSortHeaderColumn = <TData extends RowData>(
  table: Table<TData>,
  column: Column<RowData, unknown>,
  enableSortActions: boolean
): boolean =>
  canSortColumn(
    column,
    table.options.meta?.natTableSortingEnabled,
    enableSortActions,
    table.options.meta?.natTableSubHeaderColumnId ?? null
  );

/** Leaves out the hidden forced sub-header entry. */
export const getVisibleSorting = <TData extends RowData>(table: Table<TData>): SortingState =>
  stripNatTableSubHeaderSorting(table.atoms.sorting.get(), table.options.meta?.natTableSubHeaderColumnId ?? null);

/** One-based, or `null` when at most one user sort is active. */
export const getVisibleSortPriority = (sorting: SortingState, columnId: string): number | null => {
  if (sorting.length <= 1) {
    return null;
  }

  const index = sorting.findIndex((sortEntry) => sortEntry.id === columnId);

  return index >= 0 ? index + 1 : null;
};

export const getVisibleSortState = (sorting: SortingState, columnId: string): false | 'asc' | 'desc' => {
  const entry = sorting.find((sortEntry) => sortEntry.id === columnId);

  if (!entry) {
    return false;
  }

  return entry.desc ? 'desc' : 'asc';
};

export const canPinHeaderColumn = ({ context, enableColumnPinActions }: NatTableHeaderMenuOptions): boolean =>
  enableColumnPinActions &&
  (context.column.columnDef.enablePinning ?? context.table.options.meta?.natTablePinningEnabled ?? false) &&
  context.column.getCanPin();

export const canMoveHeaderColumn = ({ context }: NatTableHeaderMenuOptions, direction: NatTableColumnMoveDirection): boolean =>
  context.table.options.meta?.natTableCanMoveColumn?.(context.column.id, direction) ?? false;

export const hasHeaderMoveActions = (options: NatTableHeaderMenuOptions): boolean =>
  options.enableColumnReorderActions && (canMoveHeaderColumn(options, 'left') || canMoveHeaderColumn(options, 'right'));
