import type { RowData } from '@tanstack/angular-table';
import { createFilteredRowModel, tableMemo } from '@tanstack/angular-table';

import type { NatTableFeatures, RowModel, Table } from '../common/table-features.type';

/**
 * TanStack's `createFilteredRowModel()` without its work on unfiltered
 * tables, where it passes every row through but first resets the filter
 * results of each one. Fresh rows already start with empty filter results,
 * so only rows that an earlier filter marked need that reset.
 */
export const natGetFilteredRowModel =
  <TData extends RowData>(): ((table: Table<TData>) => () => RowModel<TData>) =>
  (table) => {
    let markedModel: RowModel<TData> | null = null;

    return tableMemo({
      feature: 'columnFilteringFeature',
      // See `natGetSortedRowModel`: the memo's `table` option rejects a generic TData.
      table: table as never,
      fnName: 'table.getFilteredRowModel',
      memoDeps: () => [table.getPreFilteredRowModel(), table.atoms.columnFilters.get(), table.atoms.globalFilter.get()],
      fn: () => {
        const rowModel = table.getPreFilteredRowModel();
        const globalFilter: unknown = table.atoms.globalFilter.get();
        const hasFilter =
          table.atoms.columnFilters.get().length > 0 || (globalFilter !== undefined && globalFilter !== null && globalFilter !== '');

        if (!hasFilter && rowModel !== markedModel) {
          markedModel = null;

          return rowModel;
        }

        markedModel = hasFilter ? rowModel : null;

        // A fresh TanStack model per recompute, for the reason given in
        // `natGetSortedRowModel`: a long-lived one would also keep old rows alive.
        return createFilteredRowModel<NatTableFeatures, TData>()(table)();
      }
      // No page-index reset hook, as in `natGetSortedRowModel`.
    });
  };
