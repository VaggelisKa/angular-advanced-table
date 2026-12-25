import type { RowData } from '@tanstack/angular-table';

import type { RowModel } from '../common/table-features.type';

/**
 * Adds a `rowsById` lookup that is built when it is first read. Filling a
 * dictionary with every id of a large dataset is a large part of a data
 * change, and without client pagination, rendering never reads it.
 */
export const withLazyRowsById = <TData extends RowData>(
  model: Pick<RowModel<TData>, 'rows' | 'flatRows'>,
  build: () => RowModel<TData>['rowsById']
): RowModel<TData> => {
  let rowsById: RowModel<TData>['rowsById'] | null = null;

  return {
    ...model,
    get rowsById(): RowModel<TData>['rowsById'] {
      return (rowsById ??= build());
    },
    set rowsById(value) {
      rowsById = value;
    }
  };
};
