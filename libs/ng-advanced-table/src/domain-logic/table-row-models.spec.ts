import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { TableOptions } from '@tanstack/angular-table';
import {
  createCoreRowModel,
  createFilteredRowModel,
  createSortedRowModel,
  injectTable,
  rowSortingFeature,
  sortFns,
  tableFeatures
} from '@tanstack/angular-table';

import type { ColumnDef, NatTableFeatures, Row, RowModel, Table, TableState } from '../common/table-features.type';
import { natGetCoreRowModel } from '../utils/core-row-model.util';
import { NAT_TABLE_FEATURES } from './table-features.const';

type Item = { id: string; name: string; amount: number; readonly tags: readonly string[] };
type ItemOptions = Partial<Omit<TableOptions<NatTableFeatures, Item>, 'data' | 'features'>>;
type DataChange = readonly [change: string, apply: (items: Item[]) => Item[]];

/** The library's feature set with TanStack's own row models, the reference for the custom ones. */
const TANSTACK_FEATURES = tableFeatures({
  ...NAT_TABLE_FEATURES,
  coreRowModel: createCoreRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel()
}) as unknown as NatTableFeatures;

const buildItem = (index: number): Item => ({
  id: `item-${index}`,
  name: ['alpha', 'beta', 'gamma', 'delta'][index % 4],
  amount: (index * 7) % 11,
  tags: [`tag-${index % 3}`]
});

const buildItems = (count: number): Item[] => Array.from({ length: count }, (_, index) => buildItem(index));

const columns: ColumnDef<Item, unknown>[] = [
  { accessorKey: 'id' },
  { accessorKey: 'name' },
  { accessorKey: 'amount' },
  { id: 'position', accessorFn: (item, index) => `${index}:${item.id}` }
];

const createTable = (data: WritableSignal<Item[]>, features: NatTableFeatures, options: ItemOptions = {}): Table<Item> =>
  // Through the Angular adapter, as the library builds its tables.
  TestBed.runInInjectionContext(() =>
    injectTable<NatTableFeatures, Item>(() => ({
      columns,
      getRowId: (item) => item.id,
      autoResetPageIndex: false,
      ...options,
      features,
      data: data()
    }))
  );

const describeRow = (row: Row<Item>): unknown => ({
  id: row.id,
  index: row.index,
  depth: row.depth,
  parentId: row.parentId,
  original: { ...row.original },
  values: columns.map((column) => row.getValue(column.id ?? (column as { accessorKey: string }).accessorKey)),
  uniqueNames: row.getUniqueValues('name'),
  filters: { ...row.columnFilters },
  filtersMeta: { ...row.columnFiltersMeta },
  selected: row.getIsSelected(),
  displayIndex: row.getDisplayIndex(),
  cells: row.getAllCells().map((cell) => cell.id),
  children: row.subRows.map((child) => child.id)
});

const describeModel = (model: RowModel<Item>): unknown => ({
  rows: model.rows.map(describeRow),
  flatRows: model.flatRows.map((row) => row.id),
  rowsById: Object.entries(model.rowsById).map(([id, row]) => [id, row.index])
});

const describeTable = (table: Table<Item>): unknown => ({
  core: describeModel(table.getCoreRowModel()),
  filtered: describeModel(table.getFilteredRowModel()),
  sorted: describeModel(table.getSortedRowModel()),
  page: describeModel(table.getRowModel()),
  selected: table.getSelectedRowModel().rows.map((row) => row.id)
});

const DATA_CHANGES: readonly DataChange[] = [
  [
    'one record is replaced',
    (items): Item[] => items.map((item, index) => (index === 3 ? { ...item, name: 'edited', amount: 99 } : item))
  ],
  ['every record is replaced', (items): Item[] => items.map((item) => ({ ...item, amount: item.amount + 1 }))],
  ['the same records arrive in a new array', (items): Item[] => [...items]],
  ['records are appended', (items): Item[] => [...items, buildItem(500), buildItem(501)]],
  ['records are inserted at the start', (items): Item[] => [buildItem(600), ...items]],
  ['records are removed', (items): Item[] => items.filter((_, index) => index % 3 !== 0)],
  ['records are reversed', (items): Item[] => [...items].reverse()],
  [
    'a record is changed in place',
    (items): Item[] => {
      items[2].name = 'changed in place';
      items[2].amount = -1;

      return [...items];
    }
  ],
  [
    'the id of a record is changed in place',
    (items): Item[] => {
      items[1].id = 'renamed';

      return [...items];
    }
  ],
  ['two records share an id', (items): Item[] => [...items, { ...items[0], name: 'duplicate' }]],
  ['all records are removed', (): Item[] => []],
  ['records return', (): Item[] => buildItems(5)]
];

const STATES: readonly (readonly [string, Partial<TableState>])[] = [
  ['no sorting or filter', {}],
  ['sorting', { sorting: [{ id: 'name', desc: false }] }],
  ['a column filter', { columnFilters: [{ id: 'name', value: 'a' }] }],
  ['a global filter', { globalFilter: 'et' }],
  [
    'sorting, both filters, and a selection',
    {
      sorting: [{ id: 'amount', desc: true }],
      columnFilters: [{ id: 'name', value: 'a' }],
      globalFilter: 'item',
      rowSelection: { ['item-2']: true, ['item-4']: true }
    }
  ]
];

describe('FEATURE: row models for large datasets', () => {
  describe('GIVEN: the same data in a table built with the TanStack row models', () => {
    describe.each(STATES)('WHEN: the data changes repeatedly with %s', (_, state) => {
      it('THEN: every row model, value, id, and filter result matches after each change', () => {
        // Two independent copies, because some changes edit records in place.
        const ours = signal(buildItems(24));
        const reference = signal(buildItems(24));
        const table = createTable(ours, NAT_TABLE_FEATURES, { state });
        const tanStackTable = createTable(reference, TANSTACK_FEATURES, { state });

        expect(describeTable(table)).toStrictEqual(describeTable(tanStackTable));

        for (const [change, apply] of DATA_CHANGES) {
          ours.set(apply(ours()));
          reference.set(apply(reference()));
          TestBed.tick();

          expect({ change, table: describeTable(table) }).toStrictEqual({ change, table: describeTable(tanStackTable) });
        }
      });
    });

    describe('WHEN: a filter is set, replaced, and cleared on unchanged data', () => {
      it('THEN: the rows carry the same filter results as TanStack rows', () => {
        const filters: Partial<TableState>[] = [
          { columnFilters: [{ id: 'name', value: 'alpha' }] },
          { columnFilters: [], globalFilter: 'beta' },
          { columnFilters: [], globalFilter: '' },
          { columnFilters: [], globalFilter: '' },
          { columnFilters: [{ id: 'name', value: 'gamma' }], globalFilter: '' }
        ];
        const state = signal<Partial<TableState>>({});
        const [table, tanStackTable] = [NAT_TABLE_FEATURES, TANSTACK_FEATURES].map((features) =>
          TestBed.runInInjectionContext(() => {
            const data = buildItems(12);

            return injectTable<NatTableFeatures, Item>(() => ({
              columns,
              data,
              features,
              state: state(),
              getRowId: (item): string => item.id,
              autoResetPageIndex: false
            }));
          })
        );

        for (const next of filters) {
          state.set(next);
          TestBed.tick();

          expect(describeTable(table)).toStrictEqual(describeTable(tanStackTable));
        }
      });
    });

    describe('WHEN: row ids come from the index because no resolver returns one', () => {
      it('THEN: it uses the same fallback ids', () => {
        const data = buildItems(4);

        for (const getRowId of [undefined, (): string => undefined as unknown as string]) {
          const ids = [NAT_TABLE_FEATURES, TANSTACK_FEATURES].map((features) =>
            createTable(signal(data), features, { getRowId })
              .getCoreRowModel()
              .rows.map((row) => row.id)
          );

          expect(ids[0]).toStrictEqual(['0', '1', '2', '3']);
          expect(ids[0]).toStrictEqual(ids[1]);
        }
      });
    });

    describe('WHEN: the options define sub-rows', () => {
      it('THEN: it builds the same tree', () => {
        const getSubRows = (item: Item): Item[] | undefined =>
          item.id.includes('/') ? undefined : [1, 2].map((child) => ({ ...item, id: `${item.id}/${child}`, amount: child }));
        const [ours, reference] = [NAT_TABLE_FEATURES, TANSTACK_FEATURES].map((features) =>
          createTable(signal(buildItems(6)), features, { getSubRows, state: { sorting: [{ id: 'amount', desc: true }] } })
        );

        expect(ours.getCoreRowModel().flatRows).toHaveLength(18);
        expect(ours.getCoreRowModel().rowsById['item-1/2'].getParentRow()?.id).toBe('item-1');
        expect(describeTable(ours)).toStrictEqual(describeTable(reference));
      });
    });
  });

  describe('GIVEN: a table with the library feature set', () => {
    describe('WHEN: the data changes', () => {
      it('THEN: each row is a new object that has created no caches yet', () => {
        const data = signal(buildItems(3));
        const table = createTable(data, NAT_TABLE_FEATURES);
        const before = table.getRowModel().rows;

        data.set([...data()]);
        TestBed.tick();

        // Fails when a TanStack release gives rows a field that turns the fast
        // path off; `core-row-model.util.ts` then has to learn that field.
        for (const [index, row] of table.getRowModel().rows.entries()) {
          const ownObjects = Object.values(row).filter((value) => typeof value === 'object' && value !== null);

          expect(row).not.toBe(before[index]);
          expect(ownObjects).toStrictEqual([row.original, row.subRows]);
        }
      });
    });

    describe('WHEN: rows are sorted without client pagination', () => {
      it('THEN: it builds the id lookup only when it is read', () => {
        const state = { sorting: [{ id: 'name', desc: true }] };
        const table = createTable(signal(buildItems(4)), NAT_TABLE_FEATURES, { state, manualPagination: true });
        const lookup = vi.spyOn(table.getCoreRowModel(), 'rowsById', 'get');
        const { rows } = table.getRowModel();

        expect(rows).toHaveLength(4);
        expect(lookup).not.toHaveBeenCalled();
        expect(table.getRow('item-2')).toBe(rows.find((row) => row.id === 'item-2'));
        expect(lookup).toHaveBeenCalledTimes(1);
      });
    });

    describe('WHEN: a row id changes before the core id lookup is read', () => {
      it('THEN: the lookup has the new id, because it was not built with the rows', () => {
        const model = createTable(signal(buildItems(2)), NAT_TABLE_FEATURES).getCoreRowModel();

        Object.assign(model.rows[0], { id: 'renamed' });

        expect(Object.keys(model.rowsById)).toStrictEqual(['renamed', 'item-1']);
      });
    });

    describe('WHEN: two rows read values', () => {
      it('THEN: neither row sees the values of the other', () => {
        const [first, second] = createTable(signal(buildItems(2)), NAT_TABLE_FEATURES).getRowModel().rows;

        expect([first.getValue('name'), second.getValue('name')]).toStrictEqual(['alpha', 'beta']);
        expect([first.getUniqueValues('name'), second.getUniqueValues('name')]).toStrictEqual([['alpha'], ['beta']]);

        first.columnFilters['name'] = false;

        expect({ ...second.columnFilters }).toStrictEqual({});
      });
    });
  });

  describe('GIVEN: a TanStack release whose rows carry a field the library does not know', () => {
    describe.each([
      ['an object with content', (row: Row<Item>): unknown => ({ mark: { rowId: row.id } })],
      ['a primitive made from the row', (row: Row<Item>): unknown => ({ mark: `mark-${row.id}` })]
    ])('WHEN: the field is %s', (_, createFields) => {
      it('THEN: it keeps the rows TanStack constructs', () => {
        const markRows = { initRowInstanceData: (row: Row<Item>): unknown => Object.assign(row, createFields(row)) };
        const features = tableFeatures({
          rowSortingFeature,
          sortFns,
          markRows,
          coreRowModel: natGetCoreRowModel<Item>()
        } as never) as unknown as NatTableFeatures;
        const { rows } = createTable(signal(buildItems(3)), features).getCoreRowModel();

        expect(rows.map((row) => row.getValue('name'))).toStrictEqual(['alpha', 'beta', 'gamma']);

        for (const row of rows) {
          expect(row).toMatchObject(createFields(row) as object);
        }
      });
    });
  });
});
