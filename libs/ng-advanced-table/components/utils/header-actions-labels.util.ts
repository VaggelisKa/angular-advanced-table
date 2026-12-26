import type { RowData } from '@tanstack/angular-table';

import type { Column } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels, NatTableAccessibilityHeaderActionSortContext } from 'ng-advanced-table/locale';

import type { NatTableSortDirection, NatTableSortIndicatorContext } from '../common/header-actions.type';

/** ARIA sort token corresponding to a TanStack sort direction. */
export type NatTableAriaSort = 'ascending' | 'descending' | 'none';

/** Sort attributes resolved from the header cell before building a sort label. */
type SortInfo = {
  readonly ariaSort: NatTableAriaSort;
  readonly sortPriority: number | null;
  readonly sortCount: number;
};

const buildSortContext = (label: string, sort: SortInfo): NatTableAccessibilityHeaderActionSortContext => ({
  label,
  sortState: sort.ariaSort,
  sortPriority: sort.sortPriority,
  sortCount: sort.sortCount
});

export const resolveSortLabel = (labels: NatTableAccessibilityHeaderActionLabels, label: string, sort: SortInfo): string =>
  labels.sortButton?.(buildSortContext(label, sort)) ?? '';

export const resolveMenuButtonLabel = (labels: NatTableAccessibilityHeaderActionLabels, label: string): string =>
  labels.menuButton?.({ label }) ?? '';

/** Maps a TanStack sort direction to its ARIA sort token. */
export const toAriaSort = (sortState: NatTableSortDirection): NatTableAriaSort => {
  if (sortState === 'asc') return 'ascending';

  if (sortState === 'desc') return 'descending';

  return 'none';
};

/** Builds the context passed to companion sort-indicator renderers. */
export const buildSortIndicatorContext = (
  sortState: NatTableSortDirection,
  ariaSort: NatTableAriaSort,
  column: Column<RowData, unknown>,
  label: string
): NatTableSortIndicatorContext<RowData> => ({
  $implicit: sortState,
  sortState,
  ariaSort,
  column,
  label
});
