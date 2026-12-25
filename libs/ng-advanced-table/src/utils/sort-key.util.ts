import type { RowData, SortFnDef } from '@tanstack/angular-table';
import { sortFns } from '@tanstack/angular-table';

import type { NatTableFeatures, SortingFn } from '../common/table-features.type';

/** The value normalizer and comparator that make up one built-in TanStack sorting function. */
export type KeyedSortingFn<TData extends RowData> = {
  readonly toKey: (value: unknown) => unknown;
  readonly compare: SortFnDef<NatTableFeatures, TData>['sort'];
};

const BUILT_IN_SORTING_FNS: ReadonlySet<unknown> = new Set(Object.values(sortFns));

const isBuiltInSortingFn = <TData extends RowData>(
  sortingFn: SortingFn<TData>
): sortingFn is SortingFn<TData> & SortFnDef<NatTableFeatures, TData> => BUILT_IN_SORTING_FNS.has(sortingFn);

const toValue = (value: unknown): unknown => value;

/**
 * The two halves of a built-in TanStack sorting function, or `null` for any
 * other (consumer) sorting function. Comparing derived keys gives the same
 * order as calling the built-in, but reads and normalizes each value once per
 * sort instead of on every comparison.
 *
 * Both halves come from the installed TanStack version. Do not reimplement
 * them here: TanStack changes the order in patch releases (9.3.6 moved `NaN`
 * and invalid dates last), and a copy silently stops matching it.
 */
export const resolveKeyedSortingFn = <TData extends RowData>(sortingFn: SortingFn<TData>): KeyedSortingFn<TData> | null =>
  isBuiltInSortingFn(sortingFn) ? { toKey: sortingFn.resolveDataValue ?? toValue, compare: sortingFn.sort } : null;
