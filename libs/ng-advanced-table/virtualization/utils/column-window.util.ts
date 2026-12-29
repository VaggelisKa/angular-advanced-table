import type { ɵNatTableColumnField } from 'ng-advanced-table';

/** In CSS pixels from the start edge of the table. */
export type ColumnSpan = { readonly from: number; readonly to: number };

export type WindowedColumn = {
  readonly width: number;
  /** Always drawn, wherever the reader scrolls. */
  readonly isKept: boolean;
};

/** Drawn beyond each edge of the view. */
export const COLUMN_MARGIN = 400;

/** Stands in for the view until it is measured. The server uses it too. */
export const INITIAL_COLUMN_SPAN: ColumnSpan = { from: 0, to: 1920 + COLUMN_MARGIN };

export const ALL_COLUMNS: ColumnSpan = { from: 0, to: Infinity };

/** With more of the columns drawn than this, gaps are not worth their own work. */
const MAX_DRAWN_SHARE = 0.75;

/** Stays the same until half the margin is used up, so that scrolling draws columns in batches. */
export const moveColumnSpan = (current: ColumnSpan, view: ColumnSpan, total: number): ColumnSpan => {
  const half = COLUMN_MARGIN / 2;
  const isEnough =
    (current.from <= 0 || current.from <= view.from - half) &&
    (current.to >= total || current.to >= view.to + half) &&
    current.to - current.from <= view.to - view.from + 2 * COLUMN_MARGIN + half;

  return isEnough ? current : { from: view.from - COLUMN_MARGIN, to: view.to + COLUMN_MARGIN };
};

/** The places of the drawn columns, or `null` to draw all of them. */
export const resolveColumnWindow = (columns: readonly WindowedColumn[], span: ColumnSpan): ReadonlySet<number> | null => {
  const drawn = new Set<number>();
  let start = 0;

  columns.forEach(({ width, isKept }, index) => {
    const end = start + width;

    if (isKept || (end > span.from && start < span.to)) drawn.add(index);

    start = end;
  });

  return drawn.size > columns.length * MAX_DRAWN_SHARE ? null : drawn;
};

/** HTML ignores what a `colspan` has beyond this. */
const MAX_GAP_SPAN = 1000;

/** What the grid reads from a field to draw a cell without content. */
const GAP = {
  custom: true,
  style: null,
  state: { rowHeader: false, rowActivationAttribute: null }
} as const;

/** Puts gaps in the place of neighboring columns that are not drawn. */
export const createColumnGaps = <TField extends ɵNatTableColumnField>(
  fields: readonly TField[],
  drawn: ReadonlySet<number>
): TField[] => {
  const result: TField[] = [];
  let gap: { span: number } | null = null;

  for (const field of fields) {
    if (drawn.has(field.index)) {
      gap = null;
      result.push(field);
    } else if (gap && gap.span < MAX_GAP_SPAN) {
      gap.span++;
    } else {
      // A string could be the id of another column. A place could make a gap trade places with a cell that stays.
      const opened = { ...GAP, id: field.column, index: field.index, column: field.column, span: 1 };

      gap = opened;
      result.push(opened as unknown as TField);
    }
  }

  return result;
};
