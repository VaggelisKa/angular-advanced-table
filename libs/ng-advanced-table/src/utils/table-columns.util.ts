import type { RowData } from '@tanstack/angular-table';

import type { ColumnDef, ColumnDefBase } from '../common/table-features.type';

/* eslint-disable @typescript-eslint/no-explicit-any -- columns of mixed value types, as in TanStack's `ColumnDef<TData, any>`. */
/** `ColumnDefBase` carries the row type for `[natTableCellOf]` without widening the literal ids. */
type NatTableColumnsDeclarer<TData extends RowData> = <const TColumns extends readonly ColumnDef<TData, any>[]>(
  columns: TColumns
) => TColumns & readonly ColumnDefBase<TData, any>[];
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Declares column definitions for the row type `TData` while keeping each
 * column's literal `id`/`accessorKey` and value type. Bound to
 * `[natTableCellOf]`, it types `natTableCell` contexts per column and rejects
 * unknown column ids. Returns `columns` unchanged at runtime.
 *
 * ```ts
 * readonly columns = natTableColumns<Position>()([
 *   { accessorKey: 'price', header: 'Price' },
 *   { id: 'notional', accessorFn: (position) => position.price * position.quantity, header: 'Notional' },
 * ]);
 * ```
 */
export const natTableColumns =
  <TData extends RowData>(): NatTableColumnsDeclarer<TData> =>
  (columns) =>
    columns;
