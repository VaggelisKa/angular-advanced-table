import type { RowData } from '@tanstack/angular-table';

import type { ColumnDef, ColumnDefBase } from '../common/table-features.type';

/** `ColumnDefBase` carries the row type for `[natTableCellOf]` without widening the literal ids. */
type NatTableColumnsDeclarer<TData extends RowData> = <const TColumns extends readonly ColumnDef<TData, unknown>[]>(
  columns: TColumns
) => TColumns & readonly ColumnDefBase<TData, unknown>[];

/**
 * Keeps each column's literal `id`/`accessorKey` and value type, so that `[natTableCellOf]` can
 * type `natTableCell` contexts per column and reject unknown column ids. Returns `columns`
 * unchanged at runtime.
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
