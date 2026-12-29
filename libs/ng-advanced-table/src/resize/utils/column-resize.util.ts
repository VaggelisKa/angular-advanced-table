import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../../common/column-render.type';
import type { Column, Header } from '../../common/table-features.type';
import { readColumnEntry } from '../../utils/column-def.util';
import { DEFAULT_MIN_COLUMN_WIDTH, RESIZE_KEYBOARD_STEP, RESIZE_KEYBOARD_STEP_LARGE } from '../column-resize.const';

export type ColumnResizeBounds = { readonly min: number; readonly max: number | null };

type ClampWidthFn<TData extends RowData> = (column: Column<TData, unknown>, width: number) => number;

export const getColumnResizeBounds = <TData extends RowData>(
  column: Column<TData, unknown>,
  userColumnSizing: Record<string, TableColumnSizingState>,
  minWidth = DEFAULT_MIN_COLUMN_WIDTH
): ColumnResizeBounds => {
  const explicitMin = readColumnEntry(userColumnSizing, column.id)?.hasMinSize === true;
  const rawMin = explicitMin ? column.columnDef.minSize : minWidth;
  // A NaN minSize would poison Math.max.
  const safeMin = typeof rawMin === 'number' && Number.isFinite(rawMin) ? rawMin : minWidth;
  const min = Math.max(Math.round(safeMin), 1);
  const rawMax = column.columnDef.maxSize;
  const max = typeof rawMax === 'number' && Number.isFinite(rawMax) && rawMax < Number.MAX_SAFE_INTEGER ? Math.round(rawMax) : null;

  return { min, max };
};

export const clampWidth = (width: number, bounds: ColumnResizeBounds): number => {
  const { min, max } = bounds;
  // A NaN min would poison Math.max.
  const safeMin = Number.isFinite(min) ? min : 1;
  const clamped = Math.max(safeMin, max !== null ? Math.min(max, width) : width);

  return Math.max(Math.round(clamped), 1);
};

export const computeKeyboardResizeWidth = ({
  key,
  current,
  min,
  max,
  isRtl
}: {
  readonly key: string;
  readonly current: number;
  readonly min: number;
  readonly max: number | null;
  readonly isRtl: boolean;
}): number | null => {
  const step = RESIZE_KEYBOARD_STEP;
  const towardEdge = isRtl ? -step : step;
  let next: number;

  switch (key) {
    case 'ArrowLeft':
      next = current - towardEdge;
      break;
    case 'ArrowRight':
      next = current + towardEdge;
      break;
    case 'Home':
      next = min;
      break;
    case 'End':
      next = max ?? current + RESIZE_KEYBOARD_STEP_LARGE;
      break;
    default:
      return null;
  }

  return clampWidth(next, { min, max });
};

/** The columns that hold cells under the header: several for a column group. */
export const getHeaderColumns = <TData extends RowData>(header: Header<TData, unknown>): Column<TData, unknown>[] =>
  header
    .getLeafHeaders()
    .filter(({ subHeaders }) => !subHeaders.length)
    .map(({ column }) => column);

/**
 * Splits `total` in proportion to the widths in `start`. What a column can't take or give because of
 * its bounds goes to the others.
 */
export const splitResizedWidth = <TData extends RowData>(
  columns: readonly Column<TData, unknown>[],
  start: ColumnSizingState,
  total: number,
  getBounds: (column: Column<TData, unknown>) => ColumnResizeBounds
): ColumnSizingState => {
  const result: ColumnSizingState = {};
  let surplus = total;
  let weight = columns.reduce((sum, { id }) => sum + start[id], 0);
  const isGrowing = total > weight;
  const getReach = (column: Column<TData, unknown>): number => {
    const { min, max } = getBounds(column);

    return (isGrowing ? (max ?? Infinity) : -min) / start[column.id];
  };

  // The columns that reach a bound first go first, so the others can share what is left.
  // `|| 0` keeps the order of columns without a maximum, as Infinity - Infinity is NaN.
  for (const column of [...columns].sort((left, right) => getReach(left) - getReach(right) || 0)) {
    const { id } = column;

    result[id] = clampWidth(weight > 0 ? (surplus * start[id]) / weight : surplus, getBounds(column));
    surplus -= result[id];
    weight -= start[id];
  }

  return result;
};

export const clampColumnSizingWidths = <TData extends RowData>(
  sizing: ColumnSizingState,
  getColumn: (columnId: string) => Column<TData, unknown> | undefined,
  clampColumnWidth: ClampWidthFn<TData>
): ColumnSizingState => {
  let result: ColumnSizingState | null = null;

  for (const columnId of Object.keys(sizing)) {
    const column = getColumn(columnId);

    if (!column) continue;

    const clamped = clampColumnWidth(column, sizing[columnId]);

    if (clamped !== sizing[columnId]) {
      (result ??= { ...sizing })[columnId] = clamped;
    }
  }

  return result ?? sizing;
};
