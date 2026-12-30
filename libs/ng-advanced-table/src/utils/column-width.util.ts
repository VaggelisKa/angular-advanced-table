import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { TableColumnSizingState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { getNumericColumnWidth, readColumnEntry } from './column-def.util';

type ClampWidthFn<TData extends RowData> = (column: Column<TData, unknown>, width: number) => number;

type FillFlexDeps<TData extends RowData> = {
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
  /** How much wider than its minimum the column can get. */
  readonly room: number;
};

type FillFlexPlan = {
  /** The width of each resized column and the minimum of each other one. */
  readonly widths: Record<string, number>;
  /** The columns that fill up first go first, so the others can share what is left. */
  readonly flex: readonly FlexColumn[];
  /** What a column gets per unit of weight is the largest result of `(container - taken) / weight`. */
  readonly shares: readonly { readonly taken: number; readonly weight: number }[];
};

/**
 * What a column can't take because of its maximum goes to the others, so space is left over only
 * when every column is at its maximum.
 */
const planFillFlex = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  { clamp, getBounds }: FillFlexDeps<TData>
): FillFlexPlan => {
  const widths: Record<string, number> = {};
  const flex: FlexColumn[] = [];
  const shares: { taken: number; weight: number }[] = [];
  let taken = 0;
  let weightLeft = 0;

  for (const column of visibleColumns) {
    const { id } = column;
    const resizedWidth = readColumnEntry(columnSizing, id);

    if (resizedWidth !== undefined) {
      widths[id] = clamp(column, resizedWidth);
    } else {
      const rawSize = column.getSize();
      // A NaN size must not poison the shared weight, and with it the width of every flex column.
      const weight = Number.isFinite(rawSize) ? Math.max(Math.round(rawSize), 1) : 1;
      const { min, max } = getBounds(column);

      flex.push({ id, weight, room: Math.max(0, (max ?? Infinity) - min) });
      widths[id] = min;
      weightLeft += weight;
    }

    taken += widths[id];
  }

  // `|| 0` keeps the order of columns without a maximum, as Infinity - Infinity is NaN.
  flex.sort((left, right) => left.room / left.weight - right.room / right.weight || 0);

  for (const { weight, room } of flex) {
    if (taken < Infinity) shares.push({ taken, weight: weightLeft });

    taken += room;
    weightLeft -= weight;
  }

  return { widths, flex, shares };
};

/** Keeps an edge on a whole pixel there when the browser or the script computes slightly less. */
const EDGE_TOLERANCE = 0.01;

/** Rounds the edges between columns, not their widths, so rounding loses no pixels. */
export const computeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexDeps<TData> & { readonly container: number }
): Record<string, number> => {
  const { widths, flex, shares } = planFillFlex(visibleColumns, columnSizing, deps);
  const share = Math.max(0, ...shares.map(({ taken, weight }) => (deps.container - taken) / weight));
  let filled = 0;
  let start = 0;

  for (const { id, weight, room } of flex) {
    filled += Math.min(room, weight * share);

    const end = Math.floor(filled + EDGE_TOLERANCE);

    widths[id] += end - start;
    start = end;
  }

  return widths;
};

/**
 * `computeFillFlexWidths` in CSS, for a region that is not measured yet, as on the server. The
 * widths read the variables, because every cell of a pinned column repeats some of them.
 */
export const describeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexDeps<TData>
): { readonly widths: Record<string, string>; readonly variables: Record<string, string> } => {
  const { widths, flex, shares } = planFillFlex(visibleColumns, columnSizing, deps);
  const cssWidths = Object.fromEntries(Object.entries(widths).map(([id, width]) => [id, `${width}px`]));
  const cssShares = shares.map(({ taken, weight }) => `(round(100cqi, 1px) - ${taken}px) / ${weight}`);
  const variables: Record<string, string> = { '--sys-nat-fill-share': `max(${['0px', ...cssShares].join(', ')})` };
  let filled = '0px';
  let start = '0px';

  for (const [place, { id, weight, room }] of flex.entries()) {
    const extra = `${weight} * var(--sys-nat-fill-share)`;
    const end = `round(down, var(--sys-nat-fill-${place}) + ${EDGE_TOLERANCE}px, 1px)`;

    variables[`--sys-nat-fill-${place}`] = `calc(${filled} + ${room < Infinity ? `min(${room}px, ${extra})` : extra})`;
    variables[`--sys-nat-width-${place}`] = `calc(${cssWidths[id]} + ${end} - ${start})`;
    cssWidths[id] = `var(--sys-nat-width-${place})`;
    filled = `var(--sys-nat-fill-${place})`;
    start = end;
  }

  return { widths: cssWidths, variables };
};

/** Adds up widths in pixels, or those of `describeFillFlexWidths`. */
export const sumCssWidths = (widths: readonly (number | string)[]): string =>
  typeof widths[0] === 'string' ? `calc(${widths.join(' + ')})` : `${widths.reduce<number>((sum, width) => sum + Number(width), 0)}px`;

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
