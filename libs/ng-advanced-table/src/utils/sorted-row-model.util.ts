import type { RowData, SortingState } from '@tanstack/angular-table';
import { createSortedRowModel, tableMemo } from '@tanstack/angular-table';

import type { NatTableFeatures, Row, RowModel, Table } from '../common/table-features.type';
import { withLazyRowsById } from './lazy-rows-by-id.util';
import type { ResolvedSortEntry } from './sort-comparator.util';
import { createComparator } from './sort-comparator.util';
import type { KeyedSortingFn } from './sort-key.util';
import { resolveKeyedSortingFn } from './sort-key.util';
import type { LastSort } from './sort-start.util';
import { continueLastSort, haveOneOrder } from './sort-start.util';
import { lazyByIndex, readValues } from './sort-values.util';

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

const sortFlatRows = <TData extends RowData>(
  table: Table<TData>,
  sorting: SortingState,
  rowModel: RowModel<TData>,
  lastSort: LastSort
): RowModel<TData> => {
  const rows = rowModel.rows;
  const entries = resolveSortEntries(table, sorting, rows);

  if (!entries.length) {
    return rowModel;
  }

  const [first] = entries;
  const compare = createComparator(entries, rows);
  const order =
    entries.length === 1 && first.keys && haveOneOrder(first.keys, Boolean(first.sortUndefined))
      ? continueLastSort(lastSort, first, rows.length, compare)
      : rows.map((_, index) => index).sort(compare);

  const sortedRows = order.map((index) => rows[index]);

  return withLazyRowsById({ rows: sortedRows, flatRows: sortedRows }, () => rowModel.rowsById);
};

/**
 * Drop-in replacement for TanStack's `getSortedRowModel()` with the same order and
 * `sortUndefined`/`invertSorting`/multi-sort semantics, but:
 *
 * - rows are not cloned: spreading every row on each sort doubles row memory and dominates sort
 *   time on large datasets;
 * - built-in sorting functions compare keys derived once per row;
 * - sorting by the same column again starts from the last order, where that cannot change the result.
 *
 * Consumer sorting functions run unchanged. Row models with sub-rows fall back to TanStack's
 * implementation.
 */
export const natGetSortedRowModel =
  <TData extends RowData>(): ((table: Table<TData>) => () => RowModel<TData>) =>
  (table) => {
    const lastSort: LastSort = { id: null, desc: false, order: [] };

    return tableMemo({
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

        return sortFlatRows(table, sorting, rowModel, lastSort);
      }
      // No page-index reset hook: the library sets `autoResetPageIndex: false` and resets
      // pagination itself.
    });
  };
