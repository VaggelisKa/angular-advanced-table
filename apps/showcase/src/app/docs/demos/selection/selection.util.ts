import type { RowSelectionState } from 'ng-advanced-table';

import type { RowSelectionSource } from './selection.type';

export const computeRowSelection = (
  source: RowSelectionSource,
  previous: { readonly source: RowSelectionSource; readonly value: RowSelectionState } | undefined
): RowSelectionState => {
  if (previous && previous.source.multiple !== source.multiple) {
    return {};
  }

  // Keep rows that still exist, so that the selection self-heals after data changes.
  const previousSelection = previous?.value ?? {};
  const next: RowSelectionState = {};

  for (const id of Object.keys(previousSelection)) {
    if (source.rowIds.has(id)) {
      next[id] = true;
    }
  }

  return next;
};
