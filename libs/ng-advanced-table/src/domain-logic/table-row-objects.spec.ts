import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { TableOptions } from '@tanstack/angular-table';
import { createCoreRowModel, createFilteredRowModel, createSortedRowModel, injectTable, tableFeatures } from '@tanstack/angular-table';

import type { ColumnDef, FilterFn, NatTableFeatures, Row, Table } from '../common/table-features.type';
import { NAT_TABLE_FEATURES } from './table-features.const';

type Item = { readonly id: string; readonly name: string; readonly amount: number };
type ItemOptions = Partial<Omit<TableOptions<NatTableFeatures, Item>, 'features'>>;

/** The library's feature set with TanStack's own row models, the reference for the custom ones. */
const TANSTACK_FEATURES = tableFeatures({
  ...NAT_TABLE_FEATURES,
  coreRowModel: createCoreRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel()
}) as unknown as NatTableFeatures;

const items: readonly Item[] = [
  { id: 'a', name: 'alpha', amount: 3 },
  { id: 'b', name: 'beta', amount: 1 },
  { id: 'c', name: 'gamma', amount: 2 }
];

const columns: ColumnDef<Item, unknown>[] = [{ accessorKey: 'id' }, { accessorKey: 'name' }, { accessorKey: 'amount' }];

const createTable = (options: () => ItemOptions, features: NatTableFeatures = NAT_TABLE_FEATURES): Table<Item> =>
  TestBed.runInInjectionContext(() =>
    injectTable<NatTableFeatures, Item>(() => ({
      columns,
      data: items,
      getRowId: (item): string => item.id,
      autoResetPageIndex: false,
      ...options(),
      features
    }))
  );

/** The same table twice: with the library's row models, and with TanStack's. */
const createTablePair = (options: () => ItemOptions): Table<Item>[] =>
  [NAT_TABLE_FEATURES, TANSTACK_FEATURES].map((features) => createTable(options, features));

describe('FEATURE: row objects as applications use them', () => {
  describe('GIVEN: an application that copies or serializes the rows it receives', () => {
    describe('WHEN: it spreads a row or turns it into JSON', () => {
      it('THEN: the public fields are the same as on a TanStack row', () => {
        const [ours, reference] = createTablePair(() => ({})).map((table) =>
          table.getRowModel().rows.map((row) => {
            const { id, index, original, depth, parentId, subRows } = { ...row };
            const json = JSON.parse(JSON.stringify(row)) as Row<Item>;

            return {
              id,
              index,
              original,
              depth,
              parentId,
              subRows,
              json: [json.id, json.index, json.original, json.depth, json.subRows]
            };
          })
        );

        expect(ours).toStrictEqual(reference);
        expect(ours[1]).toMatchObject({ id: 'b', index: 1, original: items[1], depth: 0, subRows: [] });
      });
    });
  });

  describe('GIVEN: a filter function that stores its result on the row', () => {
    describe('WHEN: the filter runs and the data then changes', () => {
      it('THEN: every row carries the same filter results and metadata as a TanStack row', () => {
        const rankByLength: FilterFn<Item> = (row, columnId, value, addMeta) => {
          const name = row.getValue<string>(columnId);

          addMeta?.({ rank: name.length });

          return name.length >= Number(value);
        };
        const data = signal(items);
        const tables = createTablePair(() => ({
          columns: [{ accessorKey: 'id' }, { accessorKey: 'name', filterFn: rankByLength }],
          data: data(),
          state: { columnFilters: [{ id: 'name', value: 5 }] }
        }));
        const readFilterResults = (table: Table<Item>): unknown => ({
          visible: table.getRowModel().rows.map((row) => row.id),
          rows: table.getCoreRowModel().rows.map((row) => [row.id, { ...row.columnFilters }, { ...row.columnFiltersMeta }])
        });

        expect(readFilterResults(tables[0])).toStrictEqual({
          visible: ['a', 'c'],
          rows: [
            ['a', { name: true }, { name: { rank: 5 } }],
            ['b', { name: false }, { name: { rank: 4 } }],
            ['c', { name: true }, { name: { rank: 5 } }]
          ]
        });
        expect(readFilterResults(tables[0])).toStrictEqual(readFilterResults(tables[1]));

        data.set([{ ...items[1], name: 'longer beta' }, items[0]]);
        TestBed.tick();

        expect(readFilterResults(tables[0])).toMatchObject({ visible: ['b', 'a'] });
        expect(readFilterResults(tables[0])).toStrictEqual(readFilterResults(tables[1]));
      });
    });
  });

  describe('GIVEN: rows whose values were already read', () => {
    describe('WHEN: the columns change and the data does not', () => {
      it('THEN: the rows give the same values as TanStack rows', () => {
        const nextColumns = signal(columns);
        const tables = createTablePair(() => ({ columns: nextColumns() }));
        const readValues = (table: Table<Item>): unknown =>
          table.getRowModel().rows.map((row) => row.getAllCells().map((cell) => [cell.column.id, cell.getValue()]));

        expect(readValues(tables[0])).toStrictEqual(readValues(tables[1]));

        nextColumns.set([{ id: 'label', accessorFn: (item): string => `${item.name} ${item.amount}` }, columns[2]]);
        TestBed.tick();

        expect(readValues(tables[0])).toStrictEqual(
          [
            ['alpha 3', 3],
            ['beta 1', 1],
            ['gamma 2', 2]
          ].map(([label, amount]) => [
            ['label', label],
            ['amount', amount]
          ])
        );
        expect(readValues(tables[0])).toStrictEqual(readValues(tables[1]));
      });
    });
  });

  describe('GIVEN: two tables that show the same records', () => {
    describe('WHEN: one table selects a row and reads different columns', () => {
      it('THEN: the rows of the other table are not affected', () => {
        const first = createTable(() => ({ state: { rowSelection: { b: true } } }));
        const second = createTable(() => ({ columns: [{ id: 'name', accessorFn: (item): string => item.name.toUpperCase() }] }));
        const read = (table: Table<Item>): unknown =>
          table.getRowModel().rows.map((row) => [row.getValue('name'), row.getIsSelected(), row.getAllCells().length]);

        expect(read(first)).toStrictEqual([
          ['alpha', false, 3],
          ['beta', true, 3],
          ['gamma', false, 3]
        ]);
        expect(read(second)).toStrictEqual([
          ['ALPHA', false, 1],
          ['BETA', false, 1],
          ['GAMMA', false, 1]
        ]);
      });
    });
  });

  describe('GIVEN: an application that freezes its state', () => {
    describe('WHEN: the frozen records are sorted, filtered, and read', () => {
      it('THEN: the table does not try to change them', () => {
        const table = createTable(() => ({
          data: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
          state: { sorting: [{ id: 'amount', desc: false }], globalFilter: 'a' }
        }));

        expect(table.getRowModel().rows.map((row) => row.getValue('name'))).toStrictEqual(['beta', 'gamma', 'alpha']);
        expect(table.getRow('c').original).toStrictEqual(items[2]);
      });
    });
  });
});
