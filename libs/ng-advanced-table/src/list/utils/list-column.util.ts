import type { RowData } from '@tanstack/angular-table';

import type { Cell, Column, Row } from '../../common/table-features.type';

/**
 * Reads TanStack's memoized per-row record: the template calls this per field on every
 * change-detection pass, so scanning `getAllCells()` would cost rows x columns^2 comparisons.
 */
export const findRowCell = <TData extends RowData>(row: Row<TData>, columnId: string): Cell<TData, unknown> | null =>
  row.getAllCellsByColumnId()[columnId] ?? null;

/** Columns without a plain-text label render their header def through `flexRender` instead. */
export const hasStaticLabel = <TData extends RowData>(column: Column<TData, unknown>): boolean => {
  const { header, meta } = column.columnDef;

  return typeof header === 'string' || !!meta?.label || !!meta?.hiddenHeaderLabel;
};

/**
 * Setting `meta.hiddenHeaderLabel` without `meta.label` removes the visible field label but keeps
 * the accessible name.
 */
export const isSrOnlyLabel = <TData extends RowData>(column: Column<TData, unknown>): boolean =>
  !!column.columnDef.meta?.hiddenHeaderLabel;
