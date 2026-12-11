import type { RowData } from '@tanstack/angular-table';

import type { ColumnDef, ColumnDefBase } from '../common/table-features.type';

/** `ColumnDefBase` carries the row type for `[natTableCellOf]` without widening the literal ids. */
type NatTableColumnsDeclarer<TData extends RowData> = <const TColumns extends readonly ColumnDef<TData, unknown>[]>(
  columns: TColumns
) => TColumns & readonly ColumnDefBase<TData, unknown>[];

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
