import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { Column } from '../common/table-features.type';
import { readColumnEntry } from './column-def.util';
import type { ClampWidthFn } from './column-width.util';

type RegionFillDeps<TData extends RowData> = {
  /** The width of the region, 0 until it is measured. */
  readonly container: number;
  readonly clamp: ClampWidthFn<TData>;
  readonly getBounds: (column: Column<TData, unknown>) => { readonly min: number; readonly max: number | null };
};

type RegionFill = {
  readonly widths?: Record<string, number>;
  /** The same widths in CSS until the region is measured, with the styles that they need on the table. */
  readonly css?: { readonly widths: Record<string, string>; readonly table: Record<string, string> };
};

type FlexColumn = {
  readonly id: string;
  readonly weight: number;
  /** How much wider than its minimum the column can get. */
  readonly room: number;
};

type FillPlan = {
  /** The width of each resized column and the minimum of each other one. */
  readonly widths: Record<string, number>;
  readonly taken: number;
  /** The columns that can fill up. */
  readonly capped: readonly FlexColumn[];
  /** The columns that share what `capped` leaves: those without a maximum, or else the last to fill up. */
  readonly rest: readonly FlexColumn[];
  readonly restRoom: number;
  readonly restWeight: number;
  /** What a column gets per unit of weight is the largest result of `(container - taken) / weight`. */
  readonly shares: readonly { readonly taken: number; readonly weight: number }[];
};

/**
 * Keeps an edge on its whole pixel when the browser or the script computes slightly less. A
 * power of two, because sizes such as 33 and 67 put edges at round decimals below a pixel.
 */
const TOLERANCE = 1 / 128;

const computeWidths = (
  { widths, taken, capped, rest, restRoom, restWeight, shares }: FillPlan,
  container: number
): Record<string, number> => {
  const share = Math.max(0, ...shares.map((step) => (container - step.taken) / step.weight));
  let space = container - taken;
  let filledWeight = 0;
  let start = 0;

  for (const { id, weight, room } of capped) {
    const extra = Math.min(room, Math.floor(weight * share + TOLERANCE));

    widths[id] += extra;
    space -= extra;
  }

  space = Math.min(restRoom, Math.max(0, space));

  // Rounds the edges between these columns, not their widths, so rounding loses no pixels.
  for (const { id, weight } of rest) {
    filledWeight += weight;

    const end = Math.floor((space * filledWeight) / restWeight + TOLERANCE);

    widths[id] += end - start;
    start = end;
  }

  return widths;
};

const floorCss = (length: string): string => `round(down, ${length} + ${TOLERANCE}px, 1px)`;

/**
 * `computeWidths` in CSS. Every cell of a pinned column repeats widths, so these stay short:
 * `grid.css` registers the variables that they share, and the browser computes those once for the
 * table.
 */
const describeWidths = ({ widths, taken, capped, rest, restRoom, restWeight, shares }: FillPlan): RegionFill['css'] => {
  const cssWidths: Record<string, string> = {};
  let space = `round(100cqi, 1px) - ${taken}px`;
  let filledWeight = 0;
  let start = '0px';

  for (const id of Object.keys(widths)) cssWidths[id] = `${widths[id]}px`;

  for (const { id, weight, room } of capped) {
    const extra = `min(${room}px, ${floorCss(`${weight} * var(--sys-nat-table-share)`)})`;

    cssWidths[id] = `calc(${cssWidths[id]} + ${extra})`;
    space += ` - ${extra}`;
  }

  for (const { id, weight } of rest) {
    filledWeight += weight;

    const end = floorCss(`var(--sys-nat-table-space) * ${filledWeight} / ${restWeight}`);

    cssWidths[id] = `calc(${cssWidths[id]} + ${end} - ${start})`;
    start = end;
  }

  return {
    widths: cssWidths,
    table: {
      // The browser widens a fixed layout to fit its columns. One without `round()` or `cqi` drops
      // this width and the columns' too, which leaves an automatic layout.
      width: 'round(0cqi, 1px)',
      '--sys-nat-table-share': `max(0px, ${shares.map((step) => `(round(100cqi, 1px) - ${step.taken}px) / ${step.weight}`).join(', ')})`,
      '--sys-nat-table-space': `clamp(0px, ${space}, ${Math.min(restRoom, 1e7)}px)`
    }
  };
};

/**
 * What a column can't take because of its maximum goes to the others, so space is left over only
 * when every column is at its maximum.
 */
export const fillRegion = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  { container, clamp, getBounds }: RegionFillDeps<TData>
): RegionFill => {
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

  // -1 when every column has a maximum, which leaves the last one in `rest`.
  const firstRest = flex.findIndex(({ room }) => room === Infinity);
  const capped = flex.slice(0, firstRest);
  const rest = flex.slice(firstRest);
  let restWeight = 1;
  let filled = taken;

  for (const { weight, room } of flex.slice(0, capped.length + 1)) {
    restWeight = weightLeft;
    shares.push({ taken: filled, weight: weightLeft });
    filled += room;
    weightLeft -= weight;
  }

  const plan = { widths, taken, capped, rest, restRoom: rest.at(0)?.room ?? 0, restWeight, shares };

  return container ? { widths: computeWidths(plan, container) } : { css: describeWidths(plan) };
};

export type FillRegion = typeof fillRegion;
