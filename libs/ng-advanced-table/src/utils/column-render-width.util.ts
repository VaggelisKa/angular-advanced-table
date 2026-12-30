import type { RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { normalizeColumnDimension } from './column-def.util';

/** `null` for a column without a resized width or an explicit size. */
const resolveColumnRenderWidth = <TData extends RowData>(
  column: Column<TData, unknown>,
  sizing: TableColumnSizingState | undefined,
  resizedWidth: number | undefined,
  widths: Record<string, number>
): string | null => {
  const hasExplicitWidth = sizing?.hasSize === true || resizedWidth !== undefined;

  if (!hasExplicitWidth) {
    return null;
  }

  const numeric = resizedWidth !== undefined ? (widths[column.id] ?? column.getSize()) : column.getSize();

  return normalizeColumnDimension(numeric);
};

const resolveBound = (hasBound: boolean, boundValue: number | string | undefined, width: string | null): string | null => {
  if (hasBound) {
    return normalizeColumnDimension(boundValue);
  }

  return width;
};

export const buildColumnWidths = <TData extends RowData>(
  column: Column<TData, unknown>,
  sizing: TableColumnSizingState | undefined,
  resizedWidth: number | undefined,
  widths: Record<string, number>
): { readonly width: string | null; readonly minWidth: string | null; readonly maxWidth: string | null } => {
  const width = resolveColumnRenderWidth(column, sizing, resizedWidth, widths);

  return {
    width,
    minWidth: resolveBound(sizing?.hasMinSize === true, column.columnDef.minSize, width),
    maxWidth: resolveBound(sizing?.hasMaxSize === true, column.columnDef.maxSize, width)
  };
};

/** A user-resized column drives the header too; otherwise header-only meta sizing applies. */
export const buildHeaderWidths = <TData extends RowData>(
  meta: Column<TData, unknown>['columnDef']['meta'],
  resizedDimension: string | null
): { readonly headerWidth: string | null; readonly headerMinWidth: string | null; readonly headerMaxWidth: string | null } => {
  const headerWidth = resizedDimension ?? normalizeColumnDimension(meta?.headerSize);

  return {
    headerWidth,
    headerMinWidth: resizedDimension ?? resolveBound(meta?.headerMinSize !== undefined, meta?.headerMinSize, headerWidth),
    headerMaxWidth: resizedDimension ?? resolveBound(meta?.headerMaxSize !== undefined, meta?.headerMaxSize, headerWidth)
  };
};
