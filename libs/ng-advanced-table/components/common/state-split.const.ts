import type { NatTableQueryState, NatTableViewState } from 'ng-advanced-table';

/** Slices `NatTableSurface` binds through `[(query)]`. */
export const NAT_TABLE_QUERY_STATE_KEYS: readonly (keyof NatTableQueryState)[] = [
  'sorting',
  'globalFilter',
  'columnFilters',
  'pagination'
];

/** Slices `NatTableSurface` binds through `[(state)]`. */
export const NAT_TABLE_VIEW_STATE_KEYS: readonly (keyof NatTableViewState)[] = [
  'columnVisibility',
  'columnOrder',
  'columnPinning',
  'columnSizing',
  'rowSelection'
];
