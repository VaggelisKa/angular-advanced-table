import type { Row } from 'ng-advanced-table';

import type { RowGroups } from './row-steps.util';
import {
  compareRows,
  countUpdates,
  isSameGroups,
  isScrolledBelowRows,
  measureRows,
  nextRowCount,
  nextSlowRowCount,
  rowsInView,
  rowsToKeep,
  showsMoreThanText
} from './row-steps.util';

/** Rows that keep changing can start over this often before every row is drawn. */
const MOST_RESTARTS = 2;
const NO_ROWS: readonly Row[] = [];
const NOT_MEASURED = { rowHeight: 0, visible: 0 };

export type DrawnRows = {
  /** How many rows, from the first, are up to date. */
  readonly count: number;
  /** Rows on the page below the others. Those that wait for their step show what they did before. */
  readonly waiting: readonly Row[];
  /** How many rows the last step took. */
  readonly step: number;
  /** 0 while it is unknown. */
  readonly rowHeight: number;
  /** How often rows had to be drawn again. */
  readonly redraws: number;
  /** How often that happened since every row was last drawn. */
  readonly restarts: number;
};

type NextRows = Pick<DrawnRows, 'count' | 'rowHeight' | 'step' | 'waiting'> & { readonly redrawn: boolean };

type RowChange = {
  readonly rows: readonly Row[];
  /** The rows on the page. */
  readonly current: readonly Row[];
  /** How many rows to draw at once. */
  readonly first: number;
  readonly groups: RowGroups;
  /** The groups of the rows on the page. */
  readonly currentGroups: RowGroups;
};

/** The first `count` rows and no others. */
export const firstRows = (count: number, redraws = 0): DrawnRows => ({
  count,
  waiting: NO_ROWS,
  step: count,
  rowHeight: 0,
  redraws,
  restarts: 0
});

/** Rows that show only text can leave the page and come back in a later step. */
const redrawRows = (table: HTMLElement, { rows, current, first }: RowChange, reached: number, before: number): NextRows => {
  const { drawn, changed } = compareRows(rows, current);
  // Redrawing pays off only when many rows would have to be created or moved.
  const keep = changed <= first;
  const step = Math.max(first, reached, keep ? drawn : 0);
  // Rows that are in view now have to stay filled.
  const { rowHeight, visible } = (rows.length - step > first ? measureRows(table) : null) ?? NOT_MEASURED;

  return { count: Math.max(step, visible), waiting: NO_ROWS, step, rowHeight, redrawn: !keep || step < before };
};

/** Taking out a row can lose focus, a draft or the state of a component, so these rows stay and wait. */
const updateRows = (table: HTMLElement, change: RowChange, reached: number): NextRows => {
  const { rows, current, first, groups, currentGroups } = change;
  const { unchanged, changed, inPlace, drawn } = countUpdates(rows, current);
  const everyRow = { count: rows.length, waiting: NO_ROWS, step: changed, rowHeight: 0, redrawn: false };

  if (changed <= first) return everyRow;

  const done = Math.max(reached, unchanged);
  const view = rowsInView(table);
  const last = Math.min(rows.length, Math.max(view.last, view.first + first));
  const staysPut = inPlace && isSameGroups(groups, currentGroups);

  // No row moves, so those above the view can wait as well.
  if (staysPut && view.first > done + first) {
    const waiting = [...current.slice(done, view.first), ...rows.slice(view.first, last), ...current.slice(last)];

    return { count: done, waiting, step: last - view.first, rowHeight: 0, redrawn: true };
  }

  const { rowHeight, visible } = measureRows(table) ?? NOT_MEASURED;
  // Rows that wait keep their old order and values, so some would show below the sub-header of another group.
  const count = Math.max(first, done, visible, groups.size && !staysPut ? drawn : 0);
  const waiting = rowsToKeep(current, rows, count);

  if (count + waiting.length < rows.length && isScrolledBelowRows(table)) return everyRow;

  return { count, waiting, step: count - unchanged, rowHeight, redrawn: true };
};

/** What to draw at once after a change. `unfinished` tells whether rows were still missing or waiting. */
export const continueRows = (table: HTMLElement, change: RowChange, previous: DrawnRows, unfinished: boolean): DrawnRows => {
  // Starting over every time would never reach the last row while the rows keep changing.
  const reached = previous.restarts < MOST_RESTARTS ? 0 : previous.count;
  const { redrawn, ...next } = showsMoreThanText(table)
    ? updateRows(table, change, reached)
    : redrawRows(table, change, reached, previous.count);
  const redraw = Number(redrawn);

  return { ...next, redraws: previous.redraws + redraw, restarts: unfinished ? previous.restarts + redraw : 0 };
};

type RowStep = {
  readonly rows: readonly Row[];
  readonly first: number;
  /** In milliseconds since the last step started. */
  readonly time: number;
};

const nextCount = (table: HTMLElement, { count, step, waiting }: DrawnRows, { rows, first, time }: RowStep): number => {
  // Browsers slow down the timers of a hidden page, and nobody waits for it to respond.
  if (table.ownerDocument.hidden) return rows.length;

  const growing = nextRowCount(count, rows.length, first);

  if (!waiting.length) return growing;

  const sized = nextSlowRowCount(count, rows.length, step, time);
  const hasMissingRows = count + waiting.length < rows.length;

  // Creating rows is slower than moving them.
  return hasMissingRows ? Math.min(growing, sized) : sized;
};

/** What to draw in the next step after a change. */
export const moreRows = (table: HTMLElement, drawn: DrawnRows, step: RowStep): DrawnRows => {
  const count = nextCount(table, drawn, step);

  return {
    ...drawn,
    count,
    waiting: rowsToKeep(drawn.waiting, step.rows, count),
    step: count - drawn.count,
    redraws: drawn.redraws + Math.sign(drawn.waiting.length)
  };
};
