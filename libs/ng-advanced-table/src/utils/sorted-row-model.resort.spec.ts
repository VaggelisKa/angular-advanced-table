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

    steps.push({
      data: pick(DATA_CHANGES)(data, added, Math.floor(random() * data.length)),
      sorting: pick([sorting, flipped, pick(SORTINGS)])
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
    describe.each<readonly [string, readonly unknown[]]>([
      ['null and 0', [null, 0, 1, -1]],
      ['numbers and NaN', [Number.NaN, 0, 1, 2]],
      ['numbers and text', [1, 'a', 2, 'b', '1']],
      ['null and text', [null, 'a', 'b']],
      ['equal dates', [new Date(1), new Date(1), new Date(2)]],
      ['undefined and numbers', [undefined, 0, 1]]
    ])('WHEN: a column of %s is turned around', (_, values) => {
      it('THEN: every order is the one TanStack gives a new table', () => {
        const random = createRandom(5);
        const data = Array.from({ length: 80 }, (_value, index) => ({
          id: `row-${index}`,
          value: values[Math.floor(random() * values.length)]
        }));
        const columns: ColumnDef<(typeof data)[number], unknown>[] = [{ accessorKey: 'value', sortFn: 'basic', sortUndefined: false }];
        const steps = [false, true, false, true].map((desc) => ({ data, sorting: [{ id: 'value', desc }] }));

        expect(idsAfterEachStep(columns, steps)).toStrictEqual(expectedIds(columns, steps));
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
