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

/**
 * How many positions can keep their order while the others move around them:
 * the length of the longest rising series.
 */
const inOrder = (positions: readonly number[]): number => {
  /** The lowest end of a rising series, by its length. It rises itself, so it can be searched by halves. */
  const ends: number[] = [];

  for (const position of positions) {
    let low = 0;
    let high = ends.length;

    while (low < high) {
      const middle = Math.floor((low + high) / 2);

      if (ends[middle] < position) low = middle + 1;
      else high = middle;
    }

    ends[low] = position;
  }

  return ends.length;
};

/** Compares the next rows with the rows that are drawn now. */
export const compareRows = (rows: readonly Row[], current: readonly Row[]): RowChanges => {
  const positions = new Map(current.map(({ id }, index) => [id, index]));
  const next = rows.map(({ id }) => positions.get(id));
  const drawn = next.findLastIndex((position) => position !== undefined) + 1;

  return { drawn, changed: drawn - inOrder(next.filter((position) => position !== undefined)) };
};

type RowMeasure = {
  /** Average height of a row. */
  readonly rowHeight: number;
  /** How many rows, from the first, reach the end of what is in view. */
  readonly visible: number;
};

/** The table's own body. Content of a header can have a table too. */
const tableBody = (table: HTMLElement): HTMLTableSectionElement | null =>
  table.querySelector<HTMLTableSectionElement>(':scope > .table-region > table > tbody');

/** What `NatTable` itself puts into a group header. */
const groupText = '.sub-header-content > span.sr-only, .sub-header-content > span[aria-hidden="true"]';

/**
 * Whether the rows on screen show more than text. Removing such a row can lose
 * focus, a draft or the state of a component, so it has to stay.
 */
export const showsMoreThanText = (table: HTMLElement): boolean => {
  const body = tableBody(table);

  return (
    !!body?.querySelector('.data-row > :not(.is-plain)') ||
    Array.from(body?.querySelectorAll('.sub-header-content *') ?? []).some((element) => !element.matches(groupText))
  );
};

/** Measures the rows on screen, or returns `null` when there is nothing to measure. */
export const measureRows = (table: HTMLElement): RowMeasure | null => {
  const body = tableBody(table);
  const region = body?.closest('.table-region');

  if (!region || !body?.rows.length) return null;

  const { height, top } = body.getBoundingClientRect();
  const rowHeight = height / body.rows.length;

  if (!rowHeight) return null;

  const bottom = Math.min(region.getBoundingClientRect().bottom, region.ownerDocument.defaultView?.innerHeight ?? 0);

  return { rowHeight, visible: withSpareRows((bottom - top) / rowHeight) };
};
