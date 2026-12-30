import type { ColumnSizingState, RowData } from '@tanstack/angular-table';

import type { Column } from '../common/table-features.type';
import { readColumnEntry } from './column-def.util';
import type { ClampWidthFn } from './column-width.util';

type FillFlexDeps<TData extends RowData> = {
  readonly clamp: ClampWidthFn<TData>;
  readonly getBounds: (column: Column<TData, unknown>) => { readonly min: number; readonly max: number | null };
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
  /** The sum of `widths`. */
  readonly taken: number;
  /** The columns that can fill up. */
  readonly capped: readonly FlexColumn[];
  /** The columns that share what `capped` leaves: those without a maximum, or else the last to fill up. */
  readonly rest: readonly FlexColumn[];
  readonly restRoom: number;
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

  // -1 when every column has a maximum, which leaves the last one in `rest`.
  const firstRest = flex.findIndex(({ room }) => room === Infinity);
  const capped = flex.slice(0, firstRest);
  const rest = flex.slice(firstRest);
  let takenWhenFull = taken;

  for (const { weight, room } of [...capped, ...rest.slice(0, 1)]) {
    shares.push({ taken: takenWhenFull, weight: weightLeft });
    takenWhenFull += room;
    weightLeft -= weight;
  }

  return { widths, taken, capped, rest, restRoom: rest.at(0)?.room ?? 0, shares };
};

/**
 * Keeps an edge on a whole pixel there when the browser or the script computes slightly less. A
 * power of two, because sizes such as 33 and 67 put edges at round decimals below a pixel.
 */
const EDGE_TOLERANCE = 1 / 128;

export const computeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexDeps<TData> & { readonly container: number }
): Record<string, number> => {
  const { widths, taken, capped, rest, restRoom, shares } = planFillFlex(visibleColumns, columnSizing, deps);
  const share = Math.max(0, ...shares.map((step) => (deps.container - step.taken) / step.weight));
  let space = deps.container - taken;
  let filledWeight = 0;
  let start = 0;

  for (const { id, weight, room } of capped) {
    const extra = Math.min(room, Math.floor(weight * share + EDGE_TOLERANCE));

    widths[id] += extra;
    space -= extra;
  }

  space = Math.min(restRoom, Math.max(0, space));

  // Rounds the edges between these columns, not their widths, so rounding loses no pixels.
  for (const { id, weight } of rest) {
    filledWeight += weight;

    const end = Math.floor((space * filledWeight) / (shares.at(-1)?.weight ?? 1) + EDGE_TOLERANCE);

    widths[id] += end - start;
    start = end;
  }

  return widths;
};

const floorCss = (length: string): string => `round(down, ${length} + ${EDGE_TOLERANCE}px, 1px)`;

/**
 * `computeFillFlexWidths` in CSS, for a region that is not measured yet, as on the server. Every
 * cell of a pinned column repeats widths, so these stay short: `grid.css` registers the variables
 * that they share, and the browser computes those once for the table.
 */
export const describeFillFlexWidths = <TData extends RowData>(
  visibleColumns: readonly Column<TData, unknown>[],
  columnSizing: ColumnSizingState,
  deps: FillFlexDeps<TData>
): { readonly widths: Record<string, string>; readonly table: Record<string, string> } => {
  const { widths, taken, capped, rest, restRoom, shares } = planFillFlex(visibleColumns, columnSizing, deps);
  const extras: Record<string, string> = {};
  let space = `round(100cqi, 1px) - ${taken}px`;
  let filledWeight = 0;
  let start = '0px';

  for (const { id, weight, room } of capped) {
    extras[id] = `min(${room}px, ${floorCss(`${weight} * var(--sys-nat-fill-share)`)})`;
    space += ` - ${extras[id]}`;
  }

  for (const { id, weight } of rest) {
    filledWeight += weight;

    const end = floorCss(`var(--sys-nat-fill-space) * ${filledWeight} / ${shares.at(-1)?.weight}`);

    extras[id] = `${end} - ${start}`;
    start = end;
  }

  return {
    widths: Object.fromEntries(
      Object.entries(widths).map(([id, width]) => [id, extras[id] ? `calc(${width}px + ${extras[id]})` : `${width}px`])
    ),
    table: {
      // The browser widens a fixed layout to fit its columns. One without `round()` drops this width
      // and the columns' too, which leaves an automatic layout.
      width: 'round(0px, 1px)',
      '--sys-nat-fill-share': `max(0px, ${shares.map((step) => `(round(100cqi, 1px) - ${step.taken}px) / ${step.weight}`).join(', ')})`,
      '--sys-nat-fill-space': `clamp(0px, ${space}, ${Math.min(restRoom, 1e7)}px)`
    }
  };
};
