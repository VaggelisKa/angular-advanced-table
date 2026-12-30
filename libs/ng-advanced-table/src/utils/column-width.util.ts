import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { getNumericColumnWidth } from './column-def.util';

export type ClampWidthFn<TData extends RowData> = (column: Column<TData, unknown>, width: number) => number;

type IntrinsicWidthDeps<TData extends RowData> = {
  readonly measured: Record<string, number>;
  readonly userSizing: Record<string, TableColumnSizingState>;
  readonly usesAuthoritativeLayout: boolean;
  readonly clamp: ClampWidthFn<TData>;
};

export const resolveIntrinsicColumnWidth = <TData extends RowData>(
  column: Column<TData, unknown>,
  context: {
    readonly measuredWidth: number | undefined;
    readonly sizing: TableColumnSizingState | undefined;
    readonly resizedWidth: number | undefined;
    readonly usesAuthoritativeLayout: boolean;
  },
  clamp: ClampWidthFn<TData>
): number => {
  const { measuredWidth, sizing, resizedWidth, usesAuthoritativeLayout } = context;

  if (resizedWidth !== undefined) {
    return clamp(column, resizedWidth);
  }

  if (!usesAuthoritativeLayout && measuredWidth !== undefined && measuredWidth > 0) {
    return measuredWidth;
  }

  const rawSize = column.getSize();
  const fixedWidth = sizing?.hasSize === true ? getNumericColumnWidth(rawSize) : null;
  const defaultWidth = Number.isFinite(rawSize) ? Math.max(Math.round(rawSize), 1) : 1;

  return fixedWidth ?? defaultWidth;
};

export const computeIntrinsicWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: IntrinsicWidthDeps<TData>
): Record<string, number> => {
  const { measured, userSizing, usesAuthoritativeLayout, clamp } = deps;
  const result: Record<string, number> = {};

  for (const column of visibleColumns) {
    result[column.id] = resolveIntrinsicColumnWidth(
      column,
      {
        measuredWidth: measured[column.id],
        sizing: userSizing[column.id],
        resizedWidth: columnSizing[column.id],
        usesAuthoritativeLayout
      },
      clamp
    );
  }

  return result;
};
