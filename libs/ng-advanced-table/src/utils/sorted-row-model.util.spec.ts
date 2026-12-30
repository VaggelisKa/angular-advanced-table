import type { SortingState } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import {
  COLUMN_VARIANTS,
  SORTINGS,
  buildRows,
  constructSortedTable,
  createColumns,
  createSortedTable,
  sortedIds,
  tanStackSortedRowModel
} from '../test-helpers/sorted-table.helper';
import type { SortRow } from '../test-helpers/sorted-table.helper';
import { natGetSortedRowModel } from './sorted-row-model.util';

describe('FEATURE: natGetSortedRowModel', () => {
  describe('GIVEN: randomized flat datasets compared with TanStack createSortedRowModel', () => {
    describe('WHEN: sorting with every column variant, direction, and multi-sort combination', () => {
      it('THEN: it produces the same row order', () => {
        // One dataset has no missing values, so every date column compares as times only.
        const datasets = [buildRows(160, 7), buildRows(160, 42), buildRows(160, 13, false)];
        const cases = datasets.flatMap((data) =>
          COLUMN_VARIANTS.flatMap(([, columns]) => SORTINGS.map((sorting) => ({ data, columns, sorting })))
        );

        for (const { data, columns, sorting } of cases) {
          expect(sortedIds(data, columns, sorting, natGetSortedRowModel)).toStrictEqual(
            sortedIds(data, columns, sorting, tanStackSortedRowModel)
          );
        }
      });
    });

    describe('WHEN: rows are sorted', () => {
      it('THEN: it returns the core row objects instead of clones', () => {
        const table = createSortedTable(buildRows(50, 3), createColumns(), [{ id: 'name', desc: false }], natGetSortedRowModel);
        const sortedRows = table.getSortedRowModel().rows;

        expect(sortedRows.every((row) => table.getCoreRowModel().rowsById[row.id] === row)).toBe(true);
        expect(table.getSortedRowModel().flatRows).toStrictEqual(sortedRows);
      });
    });

    describe('WHEN: there is no sorting, no column to sort by or no rows', () => {
      it('THEN: it returns the pre-sorted row model unchanged', () => {
        const unsorted = createSortedTable(buildRows(10, 5), createColumns(), [], natGetSortedRowModel);
        const empty = createSortedTable([], createColumns(), [{ id: 'name', desc: false }], natGetSortedRowModel);
        const unsortable = createSortedTable(buildRows(10, 5), createColumns(), [{ id: 'missing', desc: true }], natGetSortedRowModel);

        expect(unsorted.getSortedRowModel()).toBe(unsorted.getPreSortedRowModel());
        expect(empty.getSortedRowModel()).toBe(empty.getPreSortedRowModel());
        expect(unsortable.getSortedRowModel()).toBe(unsortable.getPreSortedRowModel());
      });
    });

    describe('WHEN: a datetime column holds Date subclasses that override valueOf', () => {
      it('THEN: it sorts by getTime like TanStack v9 does', () => {
        class ReversedDate extends Date {
          public override valueOf(): number {
            return -this.getTime();
          }
        }
        const data = buildRows(60, 5, false).map((row) => ({ ...row, createdAt: new ReversedDate(row.createdAt ?? 0) }));
        const columns = createColumns({ createdAt: { sortFn: 'datetime' } });
        const sorting: SortingState = [{ id: 'createdAt', desc: false }];

        expect(sortedIds(data, columns, sorting, natGetSortedRowModel)).toStrictEqual(
          sortedIds(data, columns, sorting, tanStackSortedRowModel)
        );
      });
    });

    describe('WHEN: sorting by an unknown or unsortable column', () => {
      it('THEN: it ignores that entry like TanStack does', () => {
        const data = buildRows(80, 9);
        const columns = createColumns({ name: { enableSorting: false } });
        const sorting: SortingState = [
          { id: 'missing', desc: false },
          { id: 'name', desc: false },
          { id: 'amount', desc: true }
        ];

        expect(sortedIds(data, columns, sorting, natGetSortedRowModel)).toStrictEqual(
          sortedIds(data, columns, sorting, tanStackSortedRowModel)
        );
      });
    });

    describe('WHEN: a comparison does not need a column value', () => {
      it('THEN: it only reads values the comparison uses', () => {
        const reads = new Set<string>();
        const columns: ColumnDef<SortRow, unknown>[] = [
          {
            id: 'byName',
            accessorFn: (row): never => {
              throw new Error(`unexpected read of ${row.id}`);
            },
            sortUndefined: false,
            sortFn: (rowA, rowB) => rowA.original.name.localeCompare(rowB.original.name)
          },
          {
            id: 'byId',
            accessorFn: (row): string => {
              reads.add(row.id);

              return row.id;
            },
            sortFn: 'basic'
          }
        ];
        const data = buildRows(40, 11).map((row, index) => ({ ...row, name: `name-${String(index).padStart(2, '0')}` }));
        const sorting: SortingState = [
          { id: 'byName', desc: true },
          { id: 'byId', desc: false }
        ];

        expect(sortedIds(data, columns, sorting, natGetSortedRowModel)).toStrictEqual(data.map((row) => row.id).reverse());
        expect(reads.size).toBe(0);
      });
    });

    describe('WHEN: rows carry sub-rows', () => {
      it('THEN: it falls back to TanStack sorting for the whole tree', () => {
        type TreeRow = { readonly id: string; readonly name: string; readonly children?: TreeRow[] };
        const data: TreeRow[] = [
          {
            id: 'b',
            name: 'b',
            children: [
              { id: 'b2', name: 'z' },
              { id: 'b1', name: 'a' }
            ]
          },
          { id: 'a', name: 'a' }
        ];
        const columns: ColumnDef<TreeRow, unknown>[] = [{ accessorKey: 'name' }];
        const table = constructSortedTable<TreeRow>(natGetSortedRowModel, {
          data,
          columns,
          state: { sorting: [{ id: 'name', desc: false }] },
          getRowId: (row) => row.id,
          getSubRows: (row) => row.children
        });
        const sorted = table.getSortedRowModel();

        expect(sorted.rows.map((row) => row.id)).toStrictEqual(['a', 'b']);
        expect(sorted.rows[1].subRows.map((row) => row.id)).toStrictEqual(['b1', 'b2']);
      });
    });

    describe('WHEN: sub-row sorting is cleared, then restored after the sorting function changed', () => {
      it('THEN: it sorts with the new sorting function like TanStack does', () => {
        type TreeRow = { readonly id: string; readonly name: string; readonly children?: TreeRow[] };
        const data: TreeRow[] = [
          { id: 'b', name: 'b', children: [{ id: 'b1', name: 'x' }] },
          { id: 'a', name: 'a' },
          { id: 'c', name: 'c' }
        ];
        const sorting: SortingState = [{ id: 'name', desc: false }];
        const descendingColumns: ColumnDef<TreeRow, unknown>[] = [
          { accessorKey: 'name', sortFn: (rowA, rowB) => rowB.original.name.localeCompare(rowA.original.name) }
        ];
        const table = constructSortedTable<TreeRow>(natGetSortedRowModel, {
          data,
          columns: [{ accessorKey: 'name', sortFn: 'text' }],
          state: { sorting },
          getRowId: (row) => row.id,
          getSubRows: (row) => row.children
        });

        expect(table.getSortedRowModel().rows.map((row) => row.id)).toStrictEqual(['a', 'b', 'c']);
        table.setOptions((options) => ({ ...options, state: { sorting: [] } }));
        table.getSortedRowModel();
        table.setOptions((options) => ({ ...options, columns: descendingColumns, state: { sorting } }));

        expect(table.getSortedRowModel().rows.map((row) => row.id)).toStrictEqual(['c', 'b', 'a']);
      });
    });
  });
});
