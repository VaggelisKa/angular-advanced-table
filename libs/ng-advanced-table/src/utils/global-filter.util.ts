import type { RowData } from '@tanstack/angular-table';
import { globalFilteringFeature } from '@tanstack/angular-table';

import type { Column, FilterFn } from '../common/table-features.type';
import { matchesFilterQuery } from './row-state.util';

// One-entry memos for TanStack's per-column calls. Object filter values are not memoized since they
// can be mutated.
let lastFilterValue: unknown = undefined;
let lastQuery = '';
let lastRowId: string | null = null;
let lastIdQuery = '';
let lastIdMatch = false;

const toQuery = (filterValue: unknown): string =>
  String(filterValue ?? '')
    .trim()
    .toLowerCase();

const normalizeQuery = (filterValue: unknown): string => {
  if ((typeof filterValue === 'object' && filterValue !== null) || typeof filterValue === 'function') {
    return toQuery(filterValue);
  }

  if (filterValue !== lastFilterValue) {
    lastFilterValue = filterValue;
    lastQuery = toQuery(filterValue);
  }

  return lastQuery;
};

const rowIdMatches = (rowId: string, query: string): boolean => {
  if (rowId !== lastRowId || query !== lastIdQuery) {
    lastRowId = rowId;
    lastIdQuery = query;
    lastIdMatch = matchesFilterQuery(rowId, query);
  }

  return lastIdMatch;
};

export const genericGlobalFilter: FilterFn<RowData> = (row, columnId, filterValue) => {
  const query = normalizeQuery(filterValue);

  if (!query) {
    return true;
  }

  return matchesFilterQuery(row.getValue(columnId), query) || rowIdMatches(row.id, query);
};

const canGlobalFilterColumn = (column: Column<RowData, unknown>): boolean => {
  if (column.columnDef.enableGlobalFilter === true) {
    return true;
  }

  if (column.accessorFn && column.columns.length === 0) {
    for (const row of column.table.getCoreRowModel().flatRows) {
      const value = row.getValue(column.id) ?? null;

      if (value !== null) {
        return typeof value === 'string' || typeof value === 'number';
      }
    }
  }

  return false;
};

/**
 * TanStack's default for `getColumnCanGlobalFilter` gives the same answers, but creates all cells
 * of each row it looks at. For a column without values, such as one with buttons, that is every row
 * of the table.
 */
export const natGetGlobalFilteringFeature = (): typeof globalFilteringFeature => ({
  ...globalFilteringFeature,
  getDefaultTableOptions: (table) => ({
    ...globalFilteringFeature.getDefaultTableOptions?.(table),
    getColumnCanGlobalFilter: canGlobalFilterColumn as never
  })
});
