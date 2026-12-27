import type { RowData } from '@tanstack/angular-table';

import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { TableColumnSizingState } from '../common/column-render.type';
import type { ColumnDef, SortingFn } from '../common/table-features.type';

/** Typed `T | undefined`, because a column id can be absent from the record despite its value type. */
export const readColumnEntry = <T>(record: Record<string, T>, columnId: string): T | undefined => record[columnId];

const resolveColumnDefId = <TData extends RowData>(column: ColumnDef<TData, unknown>): string | null => {
  if (column.id) return column.id;

  const accessorKey = (column as { readonly accessorKey?: unknown }).accessorKey;

  if (typeof accessorKey === 'string') return accessorKey.replace(/\./g, '_');

  return typeof column.header === 'string' ? column.header : null;
};

export const getColumnDefLeafIds = <TData extends RowData>(columns: readonly ColumnDef<TData, unknown>[]): string[] => {
  return columns.flatMap((column) => {
    const childColumns = (
      column as ColumnDef<TData, unknown> & {
        readonly columns?: readonly ColumnDef<TData, unknown>[];
      }
    ).columns;

    if (childColumns?.length) {
      return getColumnDefLeafIds(childColumns);
    }

    const columnId = resolveColumnDefId(column);

    return columnId ? [columnId] : [];
  });
};

/**
 * Reads the raw column defs, not the TanStack table, so it is safe to call from the table's options
 * factory.
 */
export const someLeafColumnDef = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[],
  predicate: (column: ColumnDef<TData, unknown>) => boolean
): boolean =>
  columns.some((column) => {
    const childColumns = (
      column as ColumnDef<TData, unknown> & {
        readonly columns?: readonly ColumnDef<TData, unknown>[];
      }
    ).columns;

    return childColumns?.length ? someLeafColumnDef(childColumns, predicate) : predicate(column);
  });

/**
 * When no leaf matches, returns the input array itself, so that reference equality keeps downstream
 * computeds stable.
 */
export const patchLeafColumnDefSorting = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[],
  columnId: string,
  sortingFn: SortingFn<TData>
): readonly ColumnDef<TData, unknown>[] => {
  const patched = columns.map((column) => {
    const childColumns = (
      column as ColumnDef<TData, unknown> & {
        readonly columns?: readonly ColumnDef<TData, unknown>[];
      }
    ).columns;

    if (childColumns?.length) {
      const patchedChildren = patchLeafColumnDefSorting(childColumns, columnId, sortingFn);

      return patchedChildren === childColumns ? column : { ...column, columns: patchedChildren };
    }

    // v9 reads the column's sort function from `sortFn` (v8: `sortingFn`).
    return resolveColumnDefId(column) === columnId ? { ...column, sortFn: sortingFn } : column;
  });

  return patched.some((column, index) => column !== columns[index]) ? patched : columns;
};

export const getUserColumnSizing = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[]
): Record<string, TableColumnSizingState> => {
  const result: Record<string, TableColumnSizingState> = {};

  // When two columns resolve to the same id, the one declared first keeps its sizing hints.
  const keepFirst = (columnId: string, sizing: TableColumnSizingState): void => {
    if (!(columnId in result)) {
      result[columnId] = sizing;
    }
  };

  for (const column of columns) {
    const childColumns = (
      column as ColumnDef<TData, unknown> & {
        readonly columns?: readonly ColumnDef<TData, unknown>[];
      }
    ).columns;

    if (childColumns?.length) {
      for (const [childId, childSizing] of Object.entries(getUserColumnSizing(childColumns))) {
        keepFirst(childId, childSizing);
      }
      continue;
    }

    const columnId = resolveColumnDefId(column);

    if (!columnId) continue;

    // TanStack applies default `size`, `minSize` and `maxSize` to runtime column definitions, so
    // read the original input defs: only user-provided sizing becomes rendered CSS.
    keepFirst(columnId, {
      hasSize: column.size !== undefined,
      hasMinSize: column.minSize !== undefined,
      hasMaxSize: column.maxSize !== undefined
    });
  }

  return result;
};

export const normalizeColumnDimension = (value: number | string | undefined): string | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? `${Math.round(value)}px` : null;
  }

  if (typeof value === 'string') {
    const trimmedValue = value.trim();

    return trimmedValue ? trimmedValue : null;
  }

  return null;
};

export const normalizeCellMaxLines = (value: number): number | null => {
  // Only +Infinity means "unlimited lines". -Infinity and NaN fall back to the default, like zero
  // and negative values.
  if (!Number.isFinite(value) && value > 0) {
    return null;
  }

  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : DEFAULT_CELL_MAX_LINES;
};

export const getNumericColumnWidth = (value: number | string | undefined): number | null => {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
  }

  if (typeof value !== 'string') {
    return null;
  }

  const pixelMatch = /^(\d+(?:\.\d+)?)px$/i.exec(value.trim());

  if (!pixelMatch) {
    return null;
  }

  const width = Number(pixelMatch[1]);

  return Number.isFinite(width) && width >= 0 ? Math.round(width) : null;
};
