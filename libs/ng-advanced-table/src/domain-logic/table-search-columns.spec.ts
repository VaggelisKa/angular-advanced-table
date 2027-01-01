import { TestBed } from '@angular/core/testing';

import type { TableOptions } from '@tanstack/angular-table';
import { globalFilteringFeature, injectTable } from '@tanstack/angular-table';

import type { ColumnDef, NatTableFeatures, Row, Table } from '../common/table-features.type';
import { NAT_TABLE_FEATURES } from './table-features.const';

type Item = { readonly id: string; readonly name: string };
type ItemOptions = Partial<Omit<TableOptions<NatTableFeatures, Item>, 'data' | 'features'>>;

/** The library's features with TanStack's own search defaults, the reference for ours. */
const TANSTACK_SEARCH: NatTableFeatures = { ...NAT_TABLE_FEATURES, globalFilteringFeature };

const columns: ColumnDef<Item, unknown>[] = [
  { accessorKey: 'name' },
  { id: 'number', accessorFn: (_, index) => index },
  { id: 'late text', accessorFn: (item, index) => (index < 2 ? [null, undefined][index] : item.name) },
  { id: 'late object', accessorFn: (item, index) => (index < 2 ? null : item) },
  { id: 'empty text', accessorFn: () => '' },
  { id: 'flag', accessorFn: () => false },
  { id: 'never a value', accessorFn: () => null },
  { id: 'object that opts in', accessorFn: (item) => item, enableGlobalFilter: true },
  { id: 'text that opts out', accessorFn: (item) => item.name, enableGlobalFilter: false },
  { id: 'buttons', cell: () => 'Edit' },
  { id: 'buttons that opt in', cell: () => 'Edit', enableGlobalFilter: true },
  { id: 'group', columns: [{ id: 'in a group', accessorFn: (item) => item.id }] },
  { id: 'group with a value', accessorKey: 'name', columns: [{ id: 'buttons in a group' }] } as ColumnDef<Item, unknown>
];

const createTable = (count: number, features: NatTableFeatures, options: ItemOptions = {}): Table<Item> => {
  const data = Array.from({ length: count }, (_, index) => ({ id: `item-${index}`, name: ['alpha', 'beta'][index % 2] }));

  return TestBed.runInInjectionContext(() =>
    injectTable<NatTableFeatures, Item>(() => ({
      columns,
      getRowId: (item): string => item.id,
      autoResetPageIndex: false,
      ...options,
      features,
      data
    }))
  );
};

const searchedColumns = (table: Table<Item>): string[] =>
  table
    .getAllFlatColumns()
    .filter((column) => column.getCanGlobalFilter())
    .map((column) => column.id);

describe('FEATURE: columns that a search looks in', () => {
  describe('GIVEN: columns with text, numbers, objects, missing values and buttons', () => {
    describe.each([
      [0, ['object that opts in']],
      [1, ['name', 'number', 'empty text', 'object that opts in', 'in a group']],
      [4, ['name', 'number', 'late text', 'empty text', 'object that opts in', 'in a group']]
    ])('WHEN: the table has %i records', (count, expected) => {
      it('THEN: it looks in the same columns as TanStack', () => {
        expect(searchedColumns(createTable(count, NAT_TABLE_FEATURES))).toStrictEqual(expected);
        expect(searchedColumns(createTable(count, TANSTACK_SEARCH))).toStrictEqual(expected);
      });
    });

    describe('WHEN: a search runs', () => {
      it('THEN: it finds the rows without creating cells', () => {
        const table = createTable(6, NAT_TABLE_FEATURES, { state: { globalFilter: 'beta' } });
        const [row] = table.getCoreRowModel().rows;
        const createCells = vi.spyOn(Object.getPrototypeOf(row) as Row<Item>, 'getAllCells');

        expect(table.getRowModel().rows.map(({ id }) => id)).toStrictEqual(['item-1', 'item-3', 'item-5']);
        expect(createCells).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: the table options decide which columns to look in', () => {
      it('THEN: that choice replaces the default', () => {
        const table = createTable(4, NAT_TABLE_FEATURES, {
          getColumnCanGlobalFilter: (column) => ['flag', 'buttons'].includes(column.id)
        });

        expect(searchedColumns(table)).toStrictEqual(['flag']);
      });
    });
  });
});
