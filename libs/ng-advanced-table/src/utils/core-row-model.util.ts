import type { RowData } from '@tanstack/angular-table';
import { constructRow, createCoreRowModel, makeObjectMap, tableMemo } from '@tanstack/angular-table';

import type { Row, RowModel, Table } from '../common/table-features.type';
import { withLazyRowsById } from './lazy-rows-by-id.util';

type RowFactory<TData extends RowData> = (id: string, index: number, original: TData) => Row<TData>;
type LazyRow<TData extends RowData> = Pick<Row<TData>, 'depth' | 'id' | 'index' | 'original' | 'parentId' | 'subRows'>;

/** Fields every row sets itself; TanStack's remaining fields are read from a sample row. */
const OWN_FIELDS: ReadonlySet<string> = new Set(['depth', 'id', 'index', 'original', 'parentId', 'subRows']);

/** An empty lookup that inherits nothing from `Object.prototype`, as TanStack makes for its row caches. */
const isEmptyDictionary = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !('toString' in value) && Reflect.ownKeys(value).length === 0;

/** Creates the dictionary the first time a row reads it, instead of once per row up front. */
const defineLazyDictionary = (rowPrototype: object, field: string, dictionaryPrototype: object | null): void => {
  const slot = `lazy:${field}`;

  Object.defineProperty(rowPrototype, field, {
    get(this: Record<string, object | undefined>): object {
      return (this[slot] ??= Object.create(dictionaryPrototype) as object);
    },
    set(this: Record<string, object | undefined>, value: object) {
      this[slot] = value;
    }
  });
};

/**
 * Builds rows that behave like TanStack's `constructRow` rows, but create
 * their value and filter caches on first use. Those caches are most of the
 * time and memory of a data change on a large dataset, where few rows are
 * ever read.
 *
 * TanStack 9.x releases differ in which caches a row has, so they are taken
 * from a sample row. Null when a field is neither an empty dictionary nor a
 * primitive that is the same for two different rows; the caller then uses
 * TanStack's own rows.
 */
const createLazyRowFactory = <TData extends RowData>(table: Table<TData>): RowFactory<TData> | null => {
  const record: object = {};
  const sample = constructRow(table, 'a', record as TData, 0, 0);
  const otherSample = constructRow(table, 'b', record as TData, 1, 0) as unknown as Record<string, unknown>;
  // Row methods stay TanStack's own, shared through the table's row prototype.
  const rowPrototype = Object.create(Object.getPrototypeOf(sample) as object) as object;

  for (const [field, value] of Object.entries(sample) as [string, unknown][]) {
    if (OWN_FIELDS.has(field)) {
      continue;
    }

    if (isEmptyDictionary(value)) {
      defineLazyDictionary(rowPrototype, field, Object.getPrototypeOf(value) as object | null);
    } else if (Object(value) !== value && Object.is(value, otherSample[field])) {
      Object.defineProperty(rowPrototype, field, { value, writable: true });
    } else {
      return null;
    }
  }

  // A constructor function, because a class cannot be given an existing prototype.
  function lazyRowConstructor(this: LazyRow<TData>, id: string, index: number, original: TData): void {
    this.id = id;
    this.index = index;
    this.original = original;
    this.depth = 0;
    this.parentId = undefined;
    this.subRows = [];
  }

  lazyRowConstructor.prototype = rowPrototype;

  const lazyRowClass = lazyRowConstructor as unknown as new (id: string, index: number, original: TData) => Row<TData>;

  return (id, index, original) => new lazyRowClass(id, index, original);
};

const buildFlatRowModel = <TData extends RowData>(table: Table<TData>, createRow: RowFactory<TData>): RowModel<TData> => {
  // `table.options` is a signal read, so read it once instead of per row.
  const { options } = table;
  const { data } = options;
  const rows = new Array<Row<TData>>(data.length);

  for (let index = 0; index < data.length; index += 1) {
    const original = data[index];

    rows[index] = createRow(options.getRowId?.(original, index) ?? String(index), index, original);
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
    let createRow: RowFactory<TData> | null = null;

    return tableMemo({
      feature: 'coreRowModelsFeature',
      // See `natGetSortedRowModel`: the memo's `table` option rejects a generic TData.
      table: table as never,
      fnName: 'table.getCoreRowModel',
      memoDeps: () => [table.options.data],
      fn: () => {
        createRow ??= createLazyRowFactory(table);

        if (!createRow || table.options.getSubRows) {
          return createCoreRowModel()(table as never)() as unknown as RowModel<TData>;
        }

        return buildFlatRowModel(table, createRow);
      }
      // No auto-reset hooks: the library turns off the page-index reset, leaves
      // the sorting reset off, and registers neither expansion nor cell selection.
    });
  };
