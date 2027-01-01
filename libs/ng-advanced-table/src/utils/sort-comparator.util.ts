import type { RowData } from '@tanstack/angular-table';

import type { ColumnDefBase, Row, SortingFn } from '../common/table-features.type';
import type { KeyedSortingFn } from './sort-key.util';
import type { RowComparator } from './sort-start.util';

/**
 * Secondary values and keys are read lazily per row index, so that an accessor only runs when a
 * comparison needs it, as in TanStack. The first built-in column compares every row anyway, so its
 * keys are read up front.
 */
export type ResolvedSortEntry<TData extends RowData> = {
  readonly id: string;
  readonly desc: boolean;
  readonly invertSorting: boolean;
  readonly sortUndefined: ColumnDefBase<TData>['sortUndefined'];
  readonly value: (index: number) => unknown;
  readonly key: (index: number) => unknown;
  /**
   * The keys read so far: of every row in source order for the first column, in no order for the
   * others. Empty for a consumer sorting function.
   */
  readonly keys: readonly unknown[];
  readonly compareKeys: KeyedSortingFn<TData>['compare'] | null;
  readonly sortingFn: SortingFn<TData>;
};

const directionOf = ({ desc, invertSorting }: Pick<ResolvedSortEntry<RowData>, 'desc' | 'invertSorting'>): number =>
  (desc ? -1 : 1) * (invertSorting ? -1 : 1);

const compareEntry = <TData extends RowData>(
  entry: ResolvedSortEntry<TData>,
  rows: readonly Row<TData>[],
  a: number,
  b: number
): number => {
  const { id, sortUndefined, value, key, compareKeys } = entry;
  const direction = directionOf(entry);

  if (sortUndefined) {
    const aUndefined = value(a) === undefined;
    const bUndefined = value(b) === undefined;

    if (aUndefined || bUndefined) {
      // Two are a tie, so the next sort entry decides. v8 still applied `'first'`/`'last'` to the pair.
      const order = Number(aUndefined) - Number(bUndefined);

      // `'first'`/`'last'` bypass the direction and `1`/`-1` follow it.
      if (sortUndefined === 'first') {
        return -order;
      }

      return sortUndefined === 'last' ? order : order * sortUndefined * direction;
    }
  }

  return direction * (compareKeys ? compareKeys(key(a), key(b), rows[a], rows[b], id) : entry.sortingFn(rows[a], rows[b], id));
};

export const createComparator = <TData extends RowData>(
  entries: readonly ResolvedSortEntry<TData>[],
  rows: readonly Row<TData>[]
): RowComparator => {
  const [first, ...others] = entries;
  const { id, sortUndefined, value, keys, compareKeys } = first;
  const direction = directionOf(first);
  const isPlain = compareKeys && !(sortUndefined && rows.some((_, index) => value(index) === undefined));

  if (isPlain && !others.length) {
    return (a, b) => direction * compareKeys(keys[a], keys[b], rows[a], rows[b], id) || a - b;
  }

  // Every pair of rows compares the first column, so its plain case is worth a shorter way.
  const compareFirst: RowComparator = isPlain
    ? (a, b): number => direction * compareKeys(keys[a], keys[b], rows[a], rows[b], id)
    : (a, b): number => compareEntry(first, rows, a, b);

  return (a, b) => {
    let result = compareFirst(a, b);

    for (let index = 0; result === 0 && index < others.length; index += 1) {
      result = compareEntry(others[index], rows, a, b);
    }

    return result === 0 ? a - b : result;
  };
};
