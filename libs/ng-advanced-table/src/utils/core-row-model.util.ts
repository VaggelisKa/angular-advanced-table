import type { RowData } from '@tanstack/angular-table';
import { constructRow, createCoreRowModel, makeObjectMap, tableMemo } from '@tanstack/angular-table';

import type { Row, RowModel, Table } from '../common/table-features.type';
import { withLazyRowsById } from './lazy-rows-by-id.util';

type ObjectMap = Record<string, unknown>;
type RowFactory<TData extends RowData> = (id: string, index: number, original: TData) => Row<TData>;

/** Every own field TanStack's `constructRow` sets with the library's feature set. */
const KNOWN_ROW_FIELDS: ReadonlySet<string> = new Set([
  '_displayIndexCache',
  '_uniqueValuesCache',
  '_valuesCache',
  'columnFilters',
  'columnFiltersMeta',
  'depth',
  'id',
  'index',
  'original',
  'parentId',
  'subRows'
]);

const aliasGetter = (prototype: object, name: string, alias: string): void => {
  Object.defineProperty(prototype, alias, Object.getOwnPropertyDescriptor(prototype, name) ?? {});
};

/**
 * A row class for one table whose instances behave like `constructRow` rows,
 * but create their four per-row dictionaries on first use. A row that is
 * never rendered, sorted, or filtered then costs one small object instead of
 * five, which is most of the time and memory of a data change on a large
 * dataset.
 */
const createLazyRowFactory = <TData extends RowData>(rowPrototype: object): RowFactory<TData> => {
  class LazyRow {
    public readonly depth = 0;
    public readonly parentId = undefined;
    public readonly subRows: Row<TData>[] = [];
    private lazyUniqueValues: ObjectMap | null = null;
    private lazyValues: ObjectMap | null = null;
    private lazyFilters: ObjectMap | null = null;
    private lazyFiltersMeta: ObjectMap | null = null;

    public constructor(
      public readonly id: string,
      public readonly index: number,
      public readonly original: TData
    ) {}

    public get uniqueValuesCache(): ObjectMap {
      return (this.lazyUniqueValues ??= makeObjectMap());
    }

    public get valuesCache(): ObjectMap {
      return (this.lazyValues ??= makeObjectMap());
    }

    public get columnFilters(): ObjectMap {
      return (this.lazyFilters ??= makeObjectMap());
    }

    public set columnFilters(value: ObjectMap) {
      this.lazyFilters = value;
    }

    public get columnFiltersMeta(): ObjectMap {
      return (this.lazyFiltersMeta ??= makeObjectMap());
    }

    public set columnFiltersMeta(value: ObjectMap) {
      this.lazyFiltersMeta = value;
    }
  }

  const prototype = LazyRow.prototype;

  // TanStack reads its own caches under these names and never replaces them.
  aliasGetter(prototype, 'valuesCache', '_valuesCache');
  aliasGetter(prototype, 'uniqueValuesCache', '_uniqueValuesCache');
  // The display index is written only when a consumer asks for one.
  Object.defineProperty(prototype, '_displayIndexCache', { value: -1, writable: true });
  // Row methods stay TanStack's own, shared through the table's row prototype.
  Object.setPrototypeOf(prototype, rowPrototype);

  return (id, index, original) => new LazyRow(id, index, original) as unknown as Row<TData>;
};

/**
 * Null when TanStack's rows carry a field this file does not know, so a later
 * TanStack version falls back to its own rows instead of losing the field.
 */
const resolveLazyRowFactory = <TData extends RowData>(table: Table<TData>): RowFactory<TData> | null => {
  const record: object = {};
  const sample = constructRow(table, '', record as TData, 0, 0);
  const fields = Object.keys(sample);

  if (fields.length !== KNOWN_ROW_FIELDS.size || !fields.every((field) => KNOWN_ROW_FIELDS.has(field))) {
    return null;
  }

  return createLazyRowFactory<TData>(Object.getPrototypeOf(sample) as object);
};

const buildFlatRowModel = <TData extends RowData>(table: Table<TData>, createRow: RowFactory<TData>): RowModel<TData> => {
  // `table.options` is a signal read, so read it once instead of per row.
  const { data, getRowId } = table.options;
  const rows = new Array<Row<TData>>(data.length);

  for (let index = 0; index < data.length; index += 1) {
    const original = data[index];

    rows[index] = createRow(getRowId?.(original, index) ?? String(index), index, original);
  }

  return withLazyRowsById({ rows, flatRows: rows }, () => {
    const rowsById = makeObjectMap() as Record<string, Row<TData>>;

    for (const row of rows) {
      rowsById[row.id] = row;
    }

    return rowsById;
  });
};

/**
 * Drop-in replacement for TanStack's `createCoreRowModel()`. Every data
 * change still builds a fresh row for every record, so records edited in
 * place are read again, but the rows and the id lookup do their work on first
 * use. Data with sub-rows falls back to TanStack's implementation.
 */
export const natGetCoreRowModel =
  <TData extends RowData>(): ((table: Table<TData>) => () => RowModel<TData>) =>
  (table) => {
    let createRow: RowFactory<TData> | null | undefined;

    return tableMemo({
      feature: 'coreRowModelsFeature',
      // See `natGetSortedRowModel`: the memo's `table` option rejects a generic TData.
      table: table as never,
      fnName: 'table.getCoreRowModel',
      memoDeps: () => [table.options.data],
      fn: () => {
        createRow ??= resolveLazyRowFactory(table);

        if (!createRow || table.options.getSubRows) {
          return createCoreRowModel()(table as never)() as unknown as RowModel<TData>;
        }

        return buildFlatRowModel(table, createRow);
      }
      // No auto-reset hooks: the library sets `autoResetPageIndex: false` and
      // registers neither expansion nor cell selection.
    });
  };
