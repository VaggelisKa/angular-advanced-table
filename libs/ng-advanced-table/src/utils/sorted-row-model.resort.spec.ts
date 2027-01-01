import type { SortingState, TableOptions } from '@tanstack/angular-table';
import { sortFns } from '@tanstack/angular-table';

import type { ColumnDef, NatTableFeatures } from '../common/table-features.type';
import {
  COLUMN_VARIANTS,
  SORTINGS,
  buildRows,
  createColumns,
  createRandom,
  createSortedTable,
  sortedIds,
  tanStackSortedRowModel
} from '../test-helpers/sorted-table.helper';
import type { SortRow } from '../test-helpers/sorted-table.helper';
import { natGetSortedRowModel } from './sorted-row-model.util';

type SortStep<TData> = { readonly data: TData[]; readonly sorting: SortingState };

type OddRow = { readonly id: string; readonly group: number; readonly value: unknown };

/** One table for all steps, so that it can reuse its last sort. */
const idsAfterEachStep = <TData extends { readonly id: string }>(
  columns: ColumnDef<TData, unknown>[],
  steps: readonly SortStep<TData>[]
): string[][] => {
  const table = createSortedTable(steps[0].data, columns, steps[0].sorting, natGetSortedRowModel);

  return steps.map(({ data, sorting }) => {
    table.setOptions((options) => ({ ...options, data, state: { sorting } }));

    return table.getSortedRowModel().rows.map((row) => row.id);
  });
};

/** A new TanStack table for each step. */
const expectedIds = <TData extends { readonly id: string }>(
  columns: ColumnDef<TData, unknown>[],
  steps: readonly SortStep<TData>[]
): string[][] => steps.map(({ data, sorting }) => sortedIds(data, columns, sorting, tanStackSortedRowModel));

const DATA_CHANGES: readonly ((data: SortRow[], added: SortRow[], at: number) => SortRow[])[] = [
  (data): SortRow[] => data,
  (data, [added], at): SortRow[] => data.map((row, index) => (index === at ? { ...added, id: row.id } : row)),
  (data, added): SortRow[] => [...data, ...added],
  (data, added): SortRow[] => [...added, ...data],
  (data, added, at): SortRow[] => [...data.slice(0, at), ...added, ...data.slice(at)],
  (data, added, at): SortRow[] => data.filter((_, index) => index < at || index >= at + added.length),
  (data): SortRow[] => [...data].reverse()
];

const buildSteps = (count: number): SortStep<SortRow>[] => {
  const random = createRandom(23);
  const pick = <T>(values: readonly T[]): T => values[Math.floor(random() * values.length)];
  const steps: SortStep<SortRow>[] = [{ data: buildRows(60, 21), sorting: SORTINGS[0] }];

  while (steps.length < count) {
    const { data, sorting } = steps[steps.length - 1];
    const added = buildRows(3, steps.length).map((row) => ({ ...row, id: `${row.id}-${steps.length}` }));
    const flipped = sorting.map((sort) => ({ ...sort, desc: !sort.desc }));
    const lastFlipped = [...sorting.slice(0, -1), ...flipped.slice(-1)];

    steps.push({
      data: pick(DATA_CHANGES)(data, added, Math.floor(random() * data.length)),
      sorting: pick([sorting, flipped, lastFlipped, sorting.slice(0, 1), pick(SORTINGS)])
    });
  }

  return steps;
};

describe('FEATURE: natGetSortedRowModel on a table that was sorted before', () => {
  describe('GIVEN: random changes of the sorting and the data, one after another', () => {
    describe.each(COLUMN_VARIANTS)('WHEN: the columns have %s', (_, columns) => {
      it('THEN: every order is the one TanStack gives a new table', () => {
        const steps = buildSteps(120);

        expect(idsAfterEachStep(columns, steps)).toStrictEqual(expectedIds(columns, steps));
      });
    });
  });

  describe('GIVEN: values the built-in functions order differently when the sort starts elsewhere', () => {
    const oddValues: readonly (readonly [string, readonly unknown[]])[] = [
      ['null and 0', [null, 0, 1, -1]],
      ['numbers and NaN', [Number.NaN, 0, 1, 2]],
      ['numbers and text', [1, 'a', 2, 'b', '1']],
      ['null and text', [null, 'a', 'b']],
      ['equal dates', [new Date(1), new Date(1), new Date(2)]],
      ['undefined and numbers', [undefined, 0, 1]]
    ];
    const buildOddRows = (values: readonly unknown[], seed: number): OddRow[] => {
      const random = createRandom(seed);

      return Array.from({ length: 80 }, (_value, index) => ({
        id: `row-${index}`,
        group: Math.floor(random() * 4),
        value: values[Math.floor(random() * values.length)]
      }));
    };

    describe.each(oddValues)(
      'WHEN: some values of the last sorted column change to %s, in a list sorted by several columns',
      (_, values) => {
        it.each([
          ['second', ['group', 'value']],
          ['third', ['group', 'half', 'value']]
        ])('THEN: every order is the one TanStack gives a new table, with it as the %s column', (_name, ids) => {
          const columns: ColumnDef<OddRow, unknown>[] = [
            { accessorKey: 'group', sortFn: 'basic' },
            { id: 'half', accessorFn: ({ group }) => group > 1, sortFn: 'basic' },
            { accessorKey: 'value', sortFn: 'basic', sortUndefined: false }
          ];
          const sortings = [false, true].flatMap((first) =>
            [false, true].map((others) => ids.map((id, index) => ({ id, desc: index ? others : first })))
          );
          const before = buildOddRows([1, 2, 3], 5);
          const odd = buildOddRows(values, 6);
          const after = before.map((row, index) => (index % 4 ? row : { ...row, value: odd[index].value }));
          const steps = sortings.flatMap((sorting) => [before, after, odd].map((data) => ({ data, sorting })));

          expect(idsAfterEachStep(columns, steps)).toStrictEqual(expectedIds(columns, steps));
        });
      }
    );

    describe.each(oddValues)('WHEN: a column of %s is turned around', (_, values) => {
      it('THEN: every order is the one TanStack gives a new table', () => {
        const data = buildOddRows(values, 5);
        const columns: ColumnDef<OddRow, unknown>[] = [{ accessorKey: 'value', sortFn: 'basic', sortUndefined: false }];
        const steps = [false, true, false, true].map((desc) => ({ data, sorting: [{ id: 'value', desc }] }));

        expect(idsAfterEachStep(columns, steps)).toStrictEqual(expectedIds(columns, steps));
      });
    });
  });

  describe('GIVEN: a list sorted by two columns', () => {
    describe('WHEN: only a few of its rows are left', () => {
      it('THEN: it sorts those', () => {
        const columns = createColumns({ name: { sortFn: 'alphanumeric' } });
        const data = buildRows(60, 21);
        const sorting = [
          { id: 'name', desc: false },
          { id: 'group', desc: false }
        ];
        const steps = [data, data.slice(0, 2)].map((rows) => ({ data: rows, sorting }));

        expect(idsAfterEachStep(columns, steps)).toStrictEqual(expectedIds(columns, steps));
      });
    });
  });

  describe('GIVEN: a large table sorted by two columns', () => {
    describe('WHEN: one row changes, a direction flips or the second column goes', () => {
      it('THEN: it compares each row a few times instead of sorting everything again', () => {
        const compare = vi.spyOn(sortFns.basic, 'sort');
        const random = createRandom(29);
        const data = buildRows(2000, 29, false).map((row) => ({ ...row, amount: random() }));
        const columns = createColumns({ group: { sortFn: 'basic' }, amount: { sortFn: 'basic' } });
        const sortedBy = (group: boolean, amount?: boolean): SortingState => [
          { id: 'group', desc: group },
          ...(amount === undefined ? [] : [{ id: 'amount', desc: amount }])
        ];
        const table = createSortedTable(data, columns, sortedBy(false), natGetSortedRowModel);
        const comparisonsAfter = (options: Partial<TableOptions<NatTableFeatures, SortRow>>): number => {
          compare.mockClear();
          table.setOptions((current) => ({ ...current, ...options }));
          table.getSortedRowModel();

          return compare.mock.calls.length;
        };

        table.getSortedRowModel();

        const first = comparisonsAfter({ state: { sorting: sortedBy(false, false) } });
        const edited = data.map((row, index) => (index === 1000 ? { ...row, amount: 2 } : row));
        const edit = comparisonsAfter({ data: edited });
        const flipBoth = comparisonsAfter({ state: { sorting: sortedBy(true, true) } });
        const flipOne = comparisonsAfter({ state: { sorting: sortedBy(true, false) } });
        const single = comparisonsAfter({ state: { sorting: sortedBy(true) } });

        compare.mockRestore();

        // Two columns are two comparisons for each pair of rows.
        expect(first).toBeGreaterThan(data.length * 8);
        expect(edit).toBeLessThan(data.length * 2.5);
        expect(flipBoth).toBeLessThan(data.length * 2.5);
        expect(flipOne).toBeLessThan(data.length * 2.5);
        expect(single).toBeLessThan(data.length * 1.5);
      });
    });

    describe('WHEN: other rows arrive that are almost in order', () => {
      it('THEN: it compares about as often as a new TanStack table, instead of starting from an order that means nothing', () => {
        const compare = vi.spyOn(sortFns.basic, 'sort');
        const random = createRandom(31);
        const columns = createColumns({ group: { sortFn: 'basic' }, amount: { sortFn: 'basic' } });
        const sorting = [
          { id: 'group', desc: false },
          { id: 'amount', desc: false }
        ];
        const buildData = (prefix: string): SortRow[] =>
          buildRows(2000, 31, false).map((row) => ({ ...row, id: `${prefix}-${row.id}`, amount: random() }));
        const table = createSortedTable(buildData('old'), columns, sorting, natGetSortedRowModel);

        table.getSortedRowModel();

        const inOrder = createSortedTable(buildData('new'), columns, sorting, natGetSortedRowModel)
          .getSortedRowModel()
          .rows.map((row) => row.original);
        const data = [...inOrder.slice(1000), ...inOrder.slice(0, 1000)];
        const newTable = createSortedTable(data, columns, sorting, tanStackSortedRowModel);

        compare.mockClear();
        table.setOptions((current) => ({ ...current, data }));
        table.getSortedRowModel();

        const replaced = compare.mock.calls.length;

        compare.mockClear();
        newTable.getSortedRowModel();

        const fresh = compare.mock.calls.length;

        compare.mockRestore();

        expect(replaced).toBeLessThan(fresh * 1.1);
      });
    });

    describe('WHEN: the second column has values that no order fits, and both directions flip', () => {
      it('THEN: it compares about as often as a new TanStack table, instead of sorting twice', () => {
        const compare = vi.spyOn(sortFns.basic, 'sort');
        const data: OddRow[] = Array.from({ length: 500 }, (_value, index) => ({
          id: `row-${index}`,
          group: (index * 7) % 5,
          value: index % 3 ? index : `${index}`
        }));
        const columns: ColumnDef<OddRow, unknown>[] = [
          { accessorKey: 'group', sortFn: 'basic' },
          { accessorKey: 'value', sortFn: 'basic' }
        ];
        const sortedBy = (desc: boolean): SortingState => [
          { id: 'group', desc },
          { id: 'value', desc }
        ];
        const table = createSortedTable(data, columns, sortedBy(false), natGetSortedRowModel);
        const newTable = createSortedTable(data, columns, sortedBy(true), tanStackSortedRowModel);

        table.getSortedRowModel();
        compare.mockClear();
        table.setOptions((current) => ({ ...current, state: { sorting: sortedBy(true) } }));
        table.getSortedRowModel();

        const flip = compare.mock.calls.length;

        compare.mockClear();
        newTable.getSortedRowModel();

        const fresh = compare.mock.calls.length;

        compare.mockRestore();

        expect(flip).toBeLessThan(fresh * 1.1);
      });
    });
  });

  describe('GIVEN: a large sorted table', () => {
    describe('WHEN: the direction flips, one row changes or sorted data arrives', () => {
      it('THEN: it compares each row once or twice instead of sorting everything again', () => {
        const compare = vi.spyOn(sortFns.basic, 'sort');
        const random = createRandom(17);
        const data = buildRows(2000, 17, false).map((row) => ({ ...row, amount: random() }));
        const columns = createColumns({ amount: { sortFn: 'basic' } });
        const table = createSortedTable(data, columns, [{ id: 'amount', desc: false }], natGetSortedRowModel);
        const comparisonsAfter = (options: Partial<TableOptions<NatTableFeatures, SortRow>>): number => {
          compare.mockClear();
          table.setOptions((current) => ({ ...current, ...options }));
          table.getSortedRowModel();

          return compare.mock.calls.length;
        };

        const first = comparisonsAfter({});
        const flip = comparisonsAfter({ state: { sorting: [{ id: 'amount', desc: true }] } });
        const edit = comparisonsAfter({ data: data.map((row, index) => (index === 1000 ? { ...row, amount: 2 } : row)) });
        const inOrder = comparisonsAfter({ data: data.map((row, index) => ({ ...row, amount: -index })) });

        compare.mockRestore();

        expect(first).toBeGreaterThan(data.length * 8);
        expect(flip).toBeLessThan(data.length * 1.2);
        expect(edit).toBeLessThan(data.length * 1.2);
        expect(inOrder).toBeLessThan(data.length * 2.2);
      });
    });
  });
});
