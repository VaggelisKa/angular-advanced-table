import { numberAttribute } from '@angular/core';

import type { Row } from 'ng-advanced-table';

export const DEFAULT_FIRST_ROWS = 30;

/** The largest step after a small one. Bigger tables take half of what they show already. */
const LARGEST_STEP = 250;
/** Rows can differ in height, so draw more than the screen seems to need. */
const withSpareRows = (count: number): number => Math.ceil(count * 1.1) + 5;

/** Reads `natTableFirstRows`. The default stands for a bare attribute and for anything that is not a number. */
export const firstRowsAttribute = (value: unknown): number =>
  value === false ? 0 : Math.max(0, Math.ceil(numberAttribute(value, DEFAULT_FIRST_ROWS)));

/** How many rows to draw after `count` rows. Growing steps keep the number of layouts low. */
export const nextRowCount = (count: number, total: number, first: number): number => {
  const next = count + Math.max(Math.min(count * 2, LARGEST_STEP), Math.ceil(count / 2));

  return total - next <= first ? total : next;
};

type RowChanges = {
  /** The number of rows up to the last one that is on screen already. */
  readonly drawn: number;
  /** How many of them are new or changed their order. */
  readonly changed: number;
};

/** Compares the next rows with the rows that are drawn now. */
export const compareRows = (rows: readonly Row[], current: readonly Row[]): RowChanges => {
  const positions = new Map(current.map(({ id }, index) => [id, index]));
  let drawn = 0;
  let kept = 0;
  let moved = 0;
  let previous = -1;

  for (const [index, { id }] of rows.entries()) {
    const position = positions.get(id);

    if (position === undefined) continue;

    if (position < previous) moved++;

    previous = position;
    drawn = index + 1;
    kept++;
  }

  return { drawn, changed: drawn - kept + moved };
};

type RowMeasure = {
  /** Average height of a row. */
  readonly rowHeight: number;
  /** How many rows, from the first, reach the end of what is in view. */
  readonly visible: number;
};

/** Measures the rows on screen, or returns `null` when there is nothing to measure. */
export const measureRows = (region: HTMLElement | undefined): RowMeasure | null => {
  const body = region?.querySelector('tbody');

  if (!region || !body?.rows.length) return null;

  const { height, top } = body.getBoundingClientRect();
  const rowHeight = height / body.rows.length;

  if (!rowHeight) return null;

  const bottom = Math.min(region.getBoundingClientRect().bottom, region.ownerDocument.defaultView?.innerHeight ?? 0);

  return { rowHeight, visible: withSpareRows((bottom - top) / rowHeight) };
};
