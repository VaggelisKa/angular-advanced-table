import type { RowData, SortingState } from '@tanstack/angular-table';
import { createSortedRowModel, tableMemo } from '@tanstack/angular-table';

import type { ColumnDefBase, NatTableFeatures, Row, RowModel, SortingFn, Table } from '../common/table-features.type';
import { withLazyRowsById } from './lazy-rows-by-id.util';
import type { KeyedSortingFn } from './sort-key.util';
import { resolveKeyedSortingFn } from './sort-key.util';
import { lazyByIndex, readValues } from './sort-values.util';

/**
 * Secondary values and keys are read lazily per row index, so that an accessor only runs when a
 * comparison needs it, as in TanStack. The first built-in column compares every row anyway, so its
 * keys are read up front into `keys`.
 */
type ResolvedSortEntry<TData extends RowData> = {
  readonly id: string;
  readonly desc: boolean;
  readonly invertSorting: boolean;
  readonly sortUndefined: ColumnDefBase<TData>['sortUndefined'];
  readonly value: (index: number) => unknown;
  readonly key: ((index: number) => unknown) | null;
  readonly keys: ArrayLike<unknown> | null;
  readonly compareKeys: KeyedSortingFn<TData>['compare'] | null;
  readonly sortingFn: SortingFn<TData>;
};

type ValueAccess = Pick<ResolvedSortEntry<RowData>, 'value' | 'key' | 'keys'>;

const resolveValueAccess = <TData extends RowData>(
  rows: readonly Row<TData>[],
  id: string,
  keyed: KeyedSortingFn<TData> | null,
  eager: boolean
): ValueAccess => {
  if (keyed && eager) {
    const values = readValues(rows, id);

    return { value: (index) => values[index], key: null, keys: values.map((value) => keyed.toKey(value)) };
  }

  const value = lazyByIndex(rows.length, (index) => rows[index].getValue(id));

  return { value, key: keyed ? lazyByIndex(rows.length, (index) => keyed.toKey(value(index))) : null, keys: null };
};

const resolveSortEntries = <TData extends RowData>(
  table: Table<TData>,
  sorting: SortingState,
  rows: readonly Row<TData>[]
): ResolvedSortEntry<TData>[] => {
  const entries: ResolvedSortEntry<TData>[] = [];

  for (const sort of sorting) {
    const column = table.getColumn(sort.id);

    if (!column?.getCanSort()) {
      continue;
    }

    const sortingFn = column.getSortFn();
    const keyed = resolveKeyedSortingFn(sortingFn);

    entries.push({
      id: sort.id,
      desc: sort.desc,
      invertSorting: column.columnDef.invertSorting ?? false,
      sortUndefined: column.columnDef.sortUndefined,
      ...resolveValueAccess(rows, sort.id, keyed, entries.length === 0),
      compareKeys: keyed?.compare ?? null,
      sortingFn
    });
  }

  return entries;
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
  const direction = (entry.desc ? -1 : 1) * (entry.invertSorting ? -1 : 1);

  return result === 0 ? 0 : result * direction;
};

const sortFlatRows = <TData extends RowData>(
  table: Table<TData>,
  sorting: SortingState,
  rowModel: RowModel<TData>
): RowModel<TData> => {
  const rows = rowModel.rows;
  const entries = resolveSortEntries(table, sorting, rows);
  const order = rows.map((_, index) => index);

  order.sort((a, b) => {
    for (const entry of entries) {
      const result = compareEntry(entry, rows, a, b);

      if (result !== 0) {
        return result;
      }
    }

    return rows[a].index - rows[b].index;
  });

  const sortedRows = order.map((index) => rows[index]);

  return withLazyRowsById({ rows: sortedRows, flatRows: sortedRows }, () => rowModel.rowsById);
};

/**
 * Drop-in replacement for TanStack's `getSortedRowModel()` with the same order and
 * `sortUndefined`/`invertSorting`/multi-sort semantics, but:
 *
 * - rows are not cloned: spreading every row on each sort doubles row memory and dominates sort
 *   time on large datasets;
 * - built-in sorting functions compare keys derived once per row.
 *
 * Consumer sorting functions run unchanged. Row models with sub-rows fall back to TanStack's
 * implementation.
 */
export const natGetSortedRowModel =
  <TData extends RowData>(): ((table: Table<TData>) => () => RowModel<TData>) =>
  (table) =>
    tableMemo({
      feature: 'rowSortingFeature',
      // `tableMemo`'s `table` option does not accept a table typed with a generic TData. The memo
      // only uses it for debug naming and the reactivity hooks.
      table: table as never,
      fnName: 'table.getSortedRowModel',
      memoDeps: () => [table.atoms.sorting.get(), table.getPreSortedRowModel()],
      fn: () => {
        const sorting = table.atoms.sorting.get();
        const rowModel = table.getPreSortedRowModel();

        if (!rowModel.rows.length || !sorting.length) {
          return rowModel;
        }

        if (rowModel.rows.some((row) => row.subRows.length > 0)) {
          // A fresh TanStack model per recompute: a long-lived one keeps its own memo, which misses
          // dependency changes made while this one short-circuited, and would serve stale rows.
          return createSortedRowModel<NatTableFeatures, TData>()(table)();
        }

        return sortFlatRows(table, sorting, rowModel);
      }
      // No page-index reset hook: the library sets `autoResetPageIndex: false` and resets
      // pagination itself.
    });
