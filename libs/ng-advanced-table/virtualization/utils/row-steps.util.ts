import { numberAttribute } from '@angular/core';

import type { Row } from 'ng-advanced-table';

export const DEFAULT_FIRST_ROWS = 30;

/** The largest step after a small one. Bigger tables take half of what they show already. */
const LARGEST_STEP = 250;
/** Rows can differ in height, so draw more than the screen seems to need. */
const withSpareRows = (count: number): number => Math.ceil(count * 1.1) + 5;

/** The default stands for a bare attribute and for anything that is not a number. */
export const firstRowsAttribute = (value: unknown): number =>
  value === false ? 0 : Math.max(0, Math.ceil(numberAttribute(value, DEFAULT_FIRST_ROWS)));

/** Growing steps keep the number of layouts low. */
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
 * The length of the longest rising series, which is how many positions can keep their order while
 * the others move around them.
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

export const compareRows = (rows: readonly Row[], current: readonly Row[]): RowChanges => {
  const positions = new Map(current.map(({ id }, index) => [id, index]));
  const next = rows.map(({ id }) => positions.get(id));
  const drawn = next.findLastIndex((position) => position !== undefined) + 1;

  return { drawn, changed: drawn - inOrder(next.filter((position) => position !== undefined)) };
};

/** In milliseconds, until the browser has painted the step. */
const STEP_TIME = 100;
/** The browser lays out the whole table after each step, so many small ones would take much longer in total. */
const MOST_STEPS = 6;

/** A component can take any time, so this sizes a step by how long the last one took. */
export const nextSlowRowCount = (count: number, total: number, step: number, time: number): number => {
  const next = Math.max(Math.ceil(total / MOST_STEPS), Math.round(step * Math.min(2, STEP_TIME / time)));

  return total - count <= next * 1.5 ? total : count + next;
};

type RowUpdates = {
  /** How many rows from the first show the same record at the same place. */
  readonly unchanged: number;
  /** How many rows are new, moved or show another record. */
  readonly changed: number;
  /** Every row stays where it is, only records changed. */
  readonly inPlace: boolean;
  /** The number of rows up to the last one that is on screen already. */
  readonly drawn: number;
};

export const countUpdates = (rows: readonly Row[], current: readonly Row[]): RowUpdates => {
  const places = new Map(current.map((row, place) => [row.id, { place, record: row.original }]));
  const known = rows.map(({ id }) => places.get(id));
  // New data makes new rows, also for records that are still the same.
  const isSame = ({ original }: Row, index: number): boolean => known[index]?.record === original;
  const different = rows.findIndex((row, index) => known[index]?.place !== index || !isSame(row, index));
  const moved = known.length - inOrder(known.filter((row) => row !== undefined).map(({ place }) => place));

  return {
    unchanged: different < 0 ? rows.length : different,
    changed: moved + rows.filter((row, index) => known[index] && !isSame(row, index)).length,
    inPlace: rows.length === current.length && known.every((row, index) => row?.place === index),
    drawn: known.findLastIndex((row) => row !== undefined) + 1
  };
};

/** By the id of the row below each sub-header. */
export type RowGroups = ReadonlyMap<string, { readonly value: unknown }>;

export const isSameGroups = (groups: RowGroups, current: RowGroups): boolean =>
  groups.size === current.size &&
  Array.from(groups).every(([id, { value }]) => current.has(id) && Object.is(current.get(id)?.value, value));

/** The rows of `current` that are still wanted, but not among the first ones. */
export const rowsToKeep = (current: readonly Row[], rows: readonly Row[], first: number): readonly Row[] => {
  if (!current.length || first >= rows.length) return [];

  const later = new Set(rows.slice(first).map(({ id }) => id));

  return current.filter(({ id }) => later.has(id));
};

type RowMeasure = {
  /** Average. */
  readonly rowHeight: number;
  /** How many rows, from the first, reach the end of what is in view. */
  readonly visible: number;
};

/** Content of a header can have a table too. */
const tableBody = (table: HTMLElement): HTMLTableSectionElement | null =>
  table.querySelector<HTMLTableSectionElement>(':scope > .table-region > table > tbody');

/** What `NatTable` itself puts into a group header. */
const groupText = '.sub-header-content > span.sr-only, .sub-header-content > span[aria-hidden="true"]';

/**
 * Removing a row that shows more than text can lose focus, a draft or the state of a component, so
 * it has to stay.
 */
export const showsMoreThanText = (table: HTMLElement): boolean => {
  const body = tableBody(table);

  return (
    !!body?.querySelector('.data-row > :not(.is-plain)') ||
    Array.from(body?.querySelectorAll('.sub-header-content *') ?? []).some((element) => !element.matches(groupText))
  );
};

type RowsInView = {
  readonly first: number;
  /** Not in view itself. */
  readonly last: number;
};

/** From the top when no row is in view. */
export const rowsInView = (table: HTMLElement): RowsInView => {
  const body = tableBody(table);
  const region = body?.closest('.table-region');

  if (!region || !body) return { first: 0, last: 0 };

  const places = Array.from(body.querySelectorAll(':scope > .data-row'), (row) => row.getBoundingClientRect());
  const { top, bottom } = region.getBoundingClientRect();
  const end = Math.min(bottom, region.ownerDocument.defaultView?.innerHeight ?? 0);

  return {
    first: Math.max(
      0,
      places.findIndex((place) => place.bottom > Math.max(top, 0))
    ),
    last: places.findLastIndex((place) => place.top < end) + 1
  };
};

/** `null` when there is nothing to measure. */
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

/**
 * A region that is as tall as its rows scrolls only to what the last row shows below itself, such as
 * a hidden menu. The space for missing rows would cover that and end the scroll.
 */
export const isScrolledBelowRows = (table: HTMLElement): boolean => {
  const region = tableBody(table)?.closest('.table-region');

  // The browser rounds both heights.
  return !!region?.scrollTop && region.clientHeight + 1 >= (region.querySelector('table')?.offsetHeight ?? 0);
};
