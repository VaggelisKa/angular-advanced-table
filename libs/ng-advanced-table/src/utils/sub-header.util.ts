import type { RowData, SortingState } from '@tanstack/angular-table';

import type { NatTableSubHeaderGroup, NatTableSubHeaderItem, NatTableSubHeaderItems } from '../common/sub-header.type';
import type { Row, SortingFn } from '../common/table-features.type';

/**
 * A user entry for the same column is dropped, so that the forced entry stays primary. Returns the
 * same reference when no sub-header column is active.
 */
export const prependForcedSortingEntry = (userSorting: SortingState, columnId: string | null): SortingState => {
  if (columnId === null) {
    return userSorting;
  }

  return [{ id: columnId, desc: false }, ...userSorting.filter((entry) => entry.id !== columnId)];
};

/** Returns the same reference when the forced entry is absent. */
export const stripNatTableSubHeaderSorting = (sorting: SortingState, columnId: string | null): SortingState => {
  if (columnId === null) {
    return sorting;
  }

  const stripped = sorting.filter((entry) => entry.id !== columnId);

  return stripped.length === sorting.length ? sorting : stripped;
};

const compareNumbersAscending = (a: number, b: number): number => {
  if (Number.isNaN(a)) {
    return Number.isNaN(b) ? 0 : 1;
  }

  if (Number.isNaN(b)) {
    return -1;
  }

  if (a === b) {
    return 0;
  }

  return a > b ? 1 : -1;
};

const compareNaturalAscending = (a: unknown, b: unknown): number => {
  if (typeof a === 'number' && typeof b === 'number') {
    return compareNumbersAscending(a, b);
  }

  const aText = String(a ?? '').toLowerCase();
  const bText = String(b ?? '').toLowerCase();

  if (aText === bText) {
    return 0;
  }

  return aText > bText ? 1 : -1;
};

const resolveOrderRank = (order: readonly unknown[], value: unknown): number => {
  // findIndex + Object.is instead of indexOf, so a listed NaN still matches.
  const rank = order.findIndex((candidate) => Object.is(candidate, value));

  return rank === -1 ? order.length : rank;
};

/**
 * Unlisted values sort after all listed ones in natural ascending order. Equal ranks compare as
 * equal, so that secondary user sort entries decide the order within a group.
 */
export const createSubHeaderOrderSortingFn = <TData extends RowData>(order: readonly unknown[]): SortingFn<TData> => {
  return (rowA, rowB, columnId) => {
    const valueA = rowA.getValue(columnId);
    const valueB = rowB.getValue(columnId);
    const rankA = resolveOrderRank(order, valueA);
    const rankB = resolveOrderRank(order, valueB);

    if (rankA !== rankB) {
      return rankA < rankB ? -1 : 1;
    }

    return rankA === order.length ? compareNaturalAscending(valueA, valueB) : 0;
  };
};

/**
 * Keyed by the id of the row that starts each group segment on the page. Row counts come from the
 * pre-pagination rows, so that a group spanning pages reports its full size.
 */
export const buildSubHeaderRowGroups = <TData extends RowData>(
  pageRows: readonly Row<TData>[],
  prePaginationRows: readonly Row<TData>[],
  columnId: string
): ReadonlyMap<string, NatTableSubHeaderGroup<TData>> => {
  const groups = new Map<string, NatTableSubHeaderGroup<TData>>();

  if (!pageRows.length) {
    return groups;
  }

  // Map keys use SameValueZero, so a NaN group still counts correctly.
  const groupRowCounts = new Map<unknown, number>();

  for (const row of prePaginationRows) {
    const value = row.getValue(columnId);

    groupRowCounts.set(value, (groupRowCounts.get(value) ?? 0) + 1);
  }

  let previousValue: unknown;
  let hasPreviousValue = false;

  for (const row of pageRows) {
    const value = row.getValue(columnId);

    if (!hasPreviousValue || !Object.is(value, previousValue)) {
      groups.set(row.id, { value, rowCountValue: groupRowCounts.get(value) ?? 0, row });
    }

    previousValue = value;
    hasPreviousValue = true;
  }

  return groups;
};

export const resolveSubHeaderValueText = (value: unknown): string => (value == null ? '' : String(value));

/**
 * Sub-header rows at or before each page row; see `NatTableRowWindowHost.subHeaderRowOffsets` for
 * why the offsets cannot come from the DOM. Empty when no sub-header renders, so that the common
 * case allocates nothing.
 */
export const buildSubHeaderRowOffsets = <TData extends RowData>(
  pageRows: readonly Row<TData>[],
  groups: ReadonlyMap<string, NatTableSubHeaderGroup<TData>>
): readonly number[] => {
  if (groups.size === 0) {
    return [];
  }

  let renderedSubHeaders = 0;

  return pageRows.map((row) => {
    if (groups.has(row.id)) {
      renderedSubHeaders += 1;
    }

    return renderedSubHeaders;
  });
};

/**
 * A sub-header that keeps its id keeps its view, and with it the text and focus of an input in its
 * template.
 *
 * A group is recognized by its value, because a sort changes its first row. With manual sorting a
 * value can start several groups: those with the same first row are matched first, the others in
 * display order. A group with a new value takes over the id of the group that had its first row, so
 * that a group can be renamed from an input in its own sub-header.
 */
export const identifySubHeaders = <TData extends RowData>(
  groups: ReadonlyMap<string, NatTableSubHeaderGroup<TData>>,
  previous?: NatTableSubHeaderItems<TData>
): NatTableSubHeaderItems<TData> => {
  const ids = new Map<string, symbol>();
  const free = new Map(previous);

  for (const [rowId, { value }] of groups) {
    const match = free.get(rowId);

    if (match && Object.is(match.subHeader.value, value)) {
      ids.set(rowId, match.id);
      free.delete(rowId);
    }
  }

  const byValue = new Map<unknown, [string, NatTableSubHeaderItem<TData>][]>();

  for (const entry of free) {
    const { value } = entry[1].subHeader;

    byValue.set(value, byValue.get(value) ?? []);
    byValue.get(value)?.push(entry);
  }

  for (const [rowId, { value }] of groups) {
    const match = ids.has(rowId) ? undefined : byValue.get(value)?.shift();

    if (match) {
      ids.set(rowId, match[1].id);
      free.delete(match[0]);
    }
  }

  // In display order, which the next call relies on.
  return new Map(
    Array.from(groups, ([rowId, subHeader]) => [rowId, { id: ids.get(rowId) ?? free.get(rowId)?.id ?? Symbol(), subHeader }])
  );
};
