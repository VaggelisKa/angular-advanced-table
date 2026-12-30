import { TestBed } from '@angular/core/testing';

import type { RowData, SortingState, TableOptions } from '@tanstack/angular-table';
import { createSortedRowModel, injectTable, rowSortingFeature, sortFns, tableFeatures } from '@tanstack/angular-table';

import type { ColumnDef, NatTableFeatures, Table } from '../common/table-features.type';
import type { natGetSortedRowModel } from '../utils/sorted-row-model.util';

export type SortRow = {
  readonly id: string;
  readonly code: string | undefined;
  readonly name: string;
  readonly amount: number | undefined;
  readonly createdAt: Date | undefined;
  readonly group: string;
};

export const createRandom = (seed: number): (() => number) => {
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;

    return (state - 1) / 2147483646;
  };
};

const NAMES = [
  'alpha',
  'Alpha',
  'beta',
  'Beta 2',
  'beta 10',
  'gamma',
  'item 9',
  'item 10',
  'Item 010',
  'x-1',
  '',
  '42',
  '9007199254740993',
  '9007199254740992'
];

export const buildRows = (count: number, seed: number, withMissing = true): SortRow[] => {
  const random = createRandom(seed);
  const pick = <T>(values: readonly T[]): T => values[Math.floor(random() * values.length)];
  const maybe = <T>(chance: number, value: () => T): T | undefined => (random() < chance && withMissing ? undefined : value());

  return Array.from({ length: count }, (_, index) => ({
    id: `row-${index}`,
    code: maybe(0.15, () => `${pick(['A', 'b', 'C'])}${Math.floor(random() * 30)}-${pick(['x', 'Y', '7'])}`),
    name: pick(NAMES),
    amount: maybe(0.1, () => pick([Math.round(random() * 100), Number.NaN, Infinity, -5, 0, 7])),
    createdAt: maybe(0.1, () =>
      withMissing && random() < 0.1 ? new Date(Number.NaN) : new Date(2026, 0, 1 + Math.floor(random() * 20))
    ),
    group: pick(['north', 'south', 'east'])
  }));
};

export const createColumns = (
  overrides: Partial<Record<keyof SortRow, Partial<ColumnDef<SortRow, unknown>>>> = {}
): ColumnDef<SortRow, unknown>[] =>
  (['code', 'name', 'amount', 'createdAt', 'group'] as const).map((key) => ({
    accessorKey: key,
    ...overrides[key]
  })) as ColumnDef<SortRow, unknown>[];

type SortedRowModelFactory = typeof natGetSortedRowModel;

const sortingFeatures = (sortedRowModel: SortedRowModelFactory): NatTableFeatures =>
  tableFeatures({ rowSortingFeature, sortedRowModel: sortedRowModel(), sortFns }) as unknown as NatTableFeatures;

/** The reference the custom row model must match. */
export const tanStackSortedRowModel: SortedRowModelFactory = createSortedRowModel as unknown as SortedRowModelFactory;

export const constructSortedTable = <TData extends RowData>(
  sortedRowModel: SortedRowModelFactory,
  options: Omit<TableOptions<NatTableFeatures, TData>, 'features'>
): Table<TData> =>
  // A bare `constructTable` has no reactivity layer to back the state atoms.
  TestBed.runInInjectionContext(() =>
    injectTable<NatTableFeatures, TData>(() => ({ ...options, features: sortingFeatures(sortedRowModel) }))
  );

export const createSortedTable = <TData extends RowData>(
  data: TData[],
  columns: ColumnDef<TData, unknown>[],
  sorting: SortingState,
  sortedRowModel: SortedRowModelFactory
): Table<TData> =>
  constructSortedTable(sortedRowModel, {
    data,
    columns,
    state: { sorting },
    getRowId: (row) => (row as { id: string }).id
  });

export const sortedIds = <TData extends RowData>(
  data: TData[],
  columns: ColumnDef<TData, unknown>[],
  sorting: SortingState,
  sortedRowModel: SortedRowModelFactory
): string[] =>
  createSortedTable(data, columns, sorting, sortedRowModel)
    .getSortedRowModel()
    .rows.map((row) => row.id);

export const SORTINGS: readonly SortingState[] = [
  [{ id: 'code', desc: false }],
  [{ id: 'code', desc: true }],
  [{ id: 'name', desc: false }],
  [{ id: 'name', desc: true }],
  [{ id: 'amount', desc: false }],
  [{ id: 'amount', desc: true }],
  [{ id: 'createdAt', desc: false }],
  [
    { id: 'group', desc: false },
    { id: 'name', desc: true },
    { id: 'amount', desc: false }
  ],
  [
    { id: 'createdAt', desc: true },
    { id: 'code', desc: false }
  ]
];

export const COLUMN_VARIANTS: readonly (readonly [string, ColumnDef<SortRow, unknown>[]])[] = [
  ['auto sorting functions', createColumns()],
  [
    'explicit built-in sorting functions',
    createColumns({
      code: { sortFn: 'alphanumericCaseSensitive' },
      name: { sortFn: 'textCaseSensitive' },
      amount: { sortFn: 'basic' },
      createdAt: { sortFn: 'datetime' },
      group: { sortFn: 'text' }
    })
  ],
  [
    'alphanumeric and text sorting on every string column',
    createColumns({ code: { sortFn: 'alphanumeric' }, name: { sortFn: 'alphanumeric' }, group: { sortFn: 'text' } })
  ],
  [
    'sortUndefined and invertSorting options',
    createColumns({
      code: { sortUndefined: 'last' },
      amount: { sortUndefined: 'first', invertSorting: true },
      createdAt: { sortUndefined: 1 },
      name: { sortUndefined: -1 }
    })
  ],
  [
    'a consumer sorting function',
    createColumns({
      name: { sortFn: (rowA, rowB) => rowA.original.name.length - rowB.original.name.length },
      amount: { sortFn: (rowA, rowB) => (rowA.original.amount ?? -1) - (rowB.original.amount ?? -1), sortUndefined: -1 }
    })
  ]
];
