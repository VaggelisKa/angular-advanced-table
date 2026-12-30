import type { RowData } from '@tanstack/angular-table';

import type { ColumnDefBase, Row, SortingFn } from '../common/table-features.type';
import type { KeyedSortingFn } from './sort-key.util';
import type { RowComparator } from './sort-start.util';

/**
 * Secondary values and keys are read lazily per row index, so that an accessor only runs when a
 * comparison needs it, as in TanStack. The first built-in column compares every row anyway, so its
 * keys are read up front into `keys`.
 */
export type ResolvedSortEntry<TData extends RowData> = {
  readonly id: string;
  readonly desc: boolean;
  readonly invertSorting: boolean;
  readonly sortUndefined: ColumnDefBase<TData>['sortUndefined'];
  readonly value: (index: number) => unknown;
  readonly key: ((index: number) => unknown) | null;
  readonly keys: readonly unknown[] | null;
  readonly compareKeys: KeyedSortingFn<TData>['compare'] | null;
  readonly sortingFn: SortingFn<TData>;
};

/** `'first'`/`'last'` bypass the direction and `1`/`-1` follow it. `null` compares the values normally. */
const compareUndefined = (
  sortUndefined: ColumnDefBase<RowData>['sortUndefined'],
  aUndefined: boolean,
  bUndefined: boolean
): { readonly order: number; readonly placement: boolean } | null => {
  if (!sortUndefined || (!aUndefined && !bUndefined)) {
    return null;
  }

  // A tie, so the next sort entry decides. v8 still applied `'first'`/`'last'` to the pair.
  if (aUndefined && bUndefined) {
    return { order: 0, placement: true };
  }

  if (sortUndefined === 'first' || sortUndefined === 'last') {
    return { order: aUndefined === (sortUndefined === 'first') ? -1 : 1, placement: true };
  }

  return { order: aUndefined ? sortUndefined : -sortUndefined, placement: false };
};

const compareValues = <TData extends RowData>(
  entry: ResolvedSortEntry<TData>,
  rows: readonly Row<TData>[],
  a: number,
  b: number
): number => {
  if (entry.keys && entry.compareKeys) {
    return entry.compareKeys(entry.keys[a], entry.keys[b], rows[a], rows[b], entry.id);
  }

  return entry.key && entry.compareKeys
    ? entry.compareKeys(entry.key(a), entry.key(b), rows[a], rows[b], entry.id)
    : entry.sortingFn(rows[a], rows[b], entry.id);
};

const directionOf = ({ desc, invertSorting }: Pick<ResolvedSortEntry<RowData>, 'desc' | 'invertSorting'>): number =>
  (desc ? -1 : 1) * (invertSorting ? -1 : 1);

const compareEntry = <TData extends RowData>(
  entry: ResolvedSortEntry<TData>,
  rows: readonly Row<TData>[],
  a: number,
  b: number
): number => {
  const undefinedOrder = entry.sortUndefined
    ? compareUndefined(entry.sortUndefined, entry.value(a) === undefined, entry.value(b) === undefined)
    : null;

  if (undefinedOrder?.placement) {
    return undefinedOrder.order;
  }

  const result = undefinedOrder?.order ?? compareValues(entry, rows, a, b);

  return result === 0 ? 0 : result * directionOf(entry);
};

export const createComparator = <TData extends RowData>(
  entries: readonly ResolvedSortEntry<TData>[],
  rows: readonly Row<TData>[]
): RowComparator => {
  const [first] = entries;
  const { id, sortUndefined, value, keys, compareKeys } = first;

  if (entries.length === 1 && keys && compareKeys && !(sortUndefined && rows.some((_, index) => value(index) === undefined))) {
    const direction = directionOf(first);

    return (a, b) => direction * compareKeys(keys[a], keys[b], rows[a], rows[b], id) || a - b;
  }

  return (a, b) => {
    for (const entry of entries) {
      const result = compareEntry(entry, rows, a, b);

      if (result !== 0) {
        return result;
      }
    }

    return a - b;
  };
};
