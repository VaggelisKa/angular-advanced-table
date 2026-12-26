import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { getNumericColumnWidth, readColumnEntry } from './column-def.util';

type ClampWidthFn<TData extends RowData> = (column: Column<TData, unknown>, width: number) => number;

type FillFlexWidthDeps<TData extends RowData> = {
  /** Measured region viewport width the flex columns fill. */
  readonly container: number;
  /** Clamps a width to a column's resize bounds. */
  readonly clamp: ClampWidthFn<TData>;
  /** Resolves a column's resize bounds (min plus optional max). */
  readonly getBounds: (column: Column<TData, unknown>) => { readonly min: number; readonly max: number | null };
  /** Looks up a visible column by id. */
  readonly getColumn: (columnId: string) => Column<TData, unknown> | undefined;
};

type IntrinsicWidthDeps<TData extends RowData> = {
  /** Header-measured widths keyed by column id. */
  readonly measured: Record<string, number>;
  /** User-declared sizing flags keyed by column id. */
  readonly userSizing: Record<string, TableColumnSizingState>;
  /** Whether the table renders authoritative (colgroup) widths. */
  readonly usesAuthoritativeLayout: boolean;
  /** Clamps a width to a column's resize bounds. */
  readonly clamp: ClampWidthFn<TData>;
};

type FlexColumn = {
  readonly id: string;
  readonly weight: number;
  readonly min: number;
  readonly max: number | null;
};

/**
 * Shares `surplus` by weight on top of each column's minimum. A column that
 * reaches its maximum stays there, and what it could not take is shared again
 * among the others, so space is left over only when every column is at its maximum.
 */
const distributeFlexSurplus = (flex: readonly FlexColumn[], surplus: number): Map<string, number> => {
  const widths = new Map<string, number>();
  let open = flex;
  let remaining = surplus;

  while (open.length > 0) {
    const totalWeight = open.reduce((total, { weight }) => total + weight, 0);
    const uncapped: FlexColumn[] = [];
    let distributed = 0;
    let taken = 0;

    for (const [index, column] of open.entries()) {
      const { id, weight, min, max } = column;
      const extra = index === open.length - 1 ? remaining - distributed : Math.floor((remaining * weight) / totalWeight);

      distributed += extra;

      if (max !== null && min + extra > max) {
        widths.set(id, max);
        taken += Math.max(0, max - min);
      } else {
        widths.set(id, min + extra);
        uncapped.push(column);
      }
    }

    if (uncapped.length === open.length) {
      break;
    }

    open = uncapped;
    remaining -= taken;
  }

  return widths;
};

/**
 * Fill-flex widths: resized columns keep their clamped width, unresized columns
 * share the remaining region surplus weighted by their intrinsic size.
 */
export const computeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexWidthDeps<TData>
): Record<string, number> => {
  const { container, clamp, getBounds, getColumn } = deps;
  const widths: Record<string, number> = {};
  const flex: FlexColumn[] = [];
  let sumPinned = 0;
  let sumFlexMins = 0;

  for (const column of visibleColumns) {
    const resizedWidth = readColumnEntry(columnSizing, column.id);

    if (resizedWidth !== undefined) {
      const width = clamp(column, resizedWidth);

      widths[column.id] = width;
      sumPinned += width;
    } else {
      const rawSize = column.getSize();
      // A NaN size must not poison the shared `totalWeight` (and thus every flex
      // column's distributed width). Fall back to the floor weight of 1, matching
      // the safe default the maxSize path already guards for with `Number.isFinite`.
      const weight = Number.isFinite(rawSize) ? Math.max(Math.round(rawSize), 1) : 1;
      const min = getBounds(column).min;
      const flexColumn = getColumn(column.id);
      const max = flexColumn ? getBounds(flexColumn).max : null;

      flex.push({ id: column.id, weight, min, max });
      sumFlexMins += min;
    }
  }

  if (flex.length === 0) {
    return widths;
  }

  const surplus = Math.max(0, container - sumPinned - sumFlexMins);

  for (const [id, width] of distributeFlexSurplus(flex, surplus)) {
    widths[id] = width;
  }

  return widths;
};

/** Per-column intrinsic width used when the table does not fill-flex. */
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
  // Guard NaN so the floor-at-one default stays a real safe fallback instead of
  // silently propagating NaN through as a resolved width.
  const defaultWidth = Number.isFinite(rawSize) ? Math.max(Math.round(rawSize), 1) : 1;

  return fixedWidth ?? defaultWidth;
};

/** Intrinsic widths for every visible column (resized width wins, else measured, else def size). */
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
