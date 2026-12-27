import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { getNumericColumnWidth, readColumnEntry } from './column-def.util';

type ClampWidthFn<TData extends RowData> = (column: Column<TData, unknown>, width: number) => number;

type FillFlexWidthDeps<TData extends RowData> = {
  readonly container: number;
  readonly clamp: ClampWidthFn<TData>;
  readonly getBounds: (column: Column<TData, unknown>) => { readonly min: number; readonly max: number | null };
};

type IntrinsicWidthDeps<TData extends RowData> = {
  readonly measured: Record<string, number>;
  readonly userSizing: Record<string, TableColumnSizingState>;
  readonly usesAuthoritativeLayout: boolean;
  readonly clamp: ClampWidthFn<TData>;
};

type FlexColumn = {
  readonly id: string;
  readonly weight: number;
  readonly min: number;
  /** How much wider than its minimum the column can get. */
  readonly room: number;
};

/**
 * What a column can't take because of its maximum goes to the others, so space is left over only
 * when every column is at its maximum.
 */
export const computeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexWidthDeps<TData>
): Record<string, number> => {
  const { container, clamp, getBounds } = deps;
  const widths: Record<string, number> = {};
  const flex: FlexColumn[] = [];
  let surplus = container;
  let totalWeight = 0;

  for (const column of visibleColumns) {
    const { id } = column;
    const resizedWidth = readColumnEntry(columnSizing, id);

    if (resizedWidth !== undefined) {
      widths[id] = clamp(column, resizedWidth);
      surplus -= widths[id];
    } else {
      const rawSize = column.getSize();
      // A NaN size must not poison the shared `totalWeight`, and with it the width of every flex
      // column.
      const weight = Number.isFinite(rawSize) ? Math.max(Math.round(rawSize), 1) : 1;
      const { min, max } = getBounds(column);

      flex.push({ id, weight, min, room: Math.max(0, (max ?? Infinity) - min) });
      surplus -= min;
      totalWeight += weight;
    }
  }

  surplus = Math.max(0, surplus);

  // The columns that fill up first go first, so the others can share what is left.
  // `|| 0` keeps the order of columns without a maximum, as Infinity - Infinity is NaN.
  flex.sort((left, right) => left.room / left.weight - right.room / right.weight || 0);

  for (const { id, weight, min, room } of flex) {
    // The last column's share is all that is left, so rounding loses no pixels.
    const extra = Math.min(room, totalWeight === weight ? surplus : Math.floor((surplus * weight) / totalWeight));

    widths[id] = min + extra;
    surplus -= extra;
    totalWeight -= weight;
  }

  return widths;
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
