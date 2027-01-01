import type { ColumnFiltersState, SortingState } from '@tanstack/angular-table';

export const normalizeSortingState = (sorting: SortingState, allowMulti: boolean): SortingState => {
  const kept = sorting.filter((entry, index) => index === (allowMulti ? sorting.findIndex(({ id }) => id === entry.id) : 0));

  // Same reference when nothing was removed, for change detection.
  return kept.length === sorting.length ? sorting : kept;
};

export const serializeSorting = (sorting: SortingState): string => {
  return sorting.map((entry) => `${entry.id}:${entry.desc ? 'desc' : 'asc'}`).join('|');
};

// Only keeps accessibility snapshotting from crashing on a value that JSON does not support. It
// defines no semantics for arbitrary objects.
const serializeColumnFilterValue = (value: unknown): string => {
  try {
    const serialized = JSON.stringify(value) as string | undefined;

    return serialized ?? String(value);
  } catch {
    return '[unserializable]';
  }
};

export const serializeColumnFilters = (columnFilters: ColumnFiltersState): string => {
  return columnFilters.map((entry) => `${entry.id}:${serializeColumnFilterValue(entry.value)}`).join('|');
};

export const sortDirection = (desc: boolean): 'ascending' | 'descending' => (desc ? 'descending' : 'ascending');

export const resolveFilterState = (
  hasGlobalFilter: boolean,
  hasColumnFilters: boolean
): 'global-and-column' | 'global' | 'column' | 'none' => {
  if (hasGlobalFilter) {
    return hasColumnFilters ? 'global-and-column' : 'global';
  }

  return hasColumnFilters ? 'column' : 'none';
};
