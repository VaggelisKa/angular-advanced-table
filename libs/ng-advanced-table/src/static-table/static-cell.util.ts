import type { RowData } from '@tanstack/angular-table';
import { constructCell } from '@tanstack/angular-table';

import type { CellContext, Column, Row } from '../common/table-features.type';

/** Only TanStack's built-in text renderer can be replaced by interpolation. */
export const isPlainField = <TData extends RowData>({ id, columnDef, table }: Column<TData>): boolean =>
  'accessorKey' in columnDef &&
  columnDef.accessorKey === id &&
  !id.includes('.') &&
  !('accessorFn' in columnDef) &&
  !columnDef.meta?.cellTone &&
  table.options.defaultColumn?.cell === undefined &&
  columnDef.cell === table.getDefaultColumnDef().cell;

type StaticCellContent<TData extends RowData> = string | number | boolean | bigint | CellContext<TData>;

/**
 * Keep custom contexts stable across checks and column moves. Getting a row's
 * visible cells would also construct all its plain (and hidden) siblings.
 */
export const createStaticCellReader = <TData extends RowData>() => {
  const columns = new WeakMap<Column<TData>, WeakMap<Row<TData>, CellContext<TData>>>();

  return (row: Row<TData>, column: Column<TData>, plain: boolean): StaticCellContent<TData> => {
    if (plain) {
      // Share the row's accessor cache with sorting and filtering, including
      // getter-backed records. Nullish values need renderFallbackValue.
      const value = row.getValue(column.id);

      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
        return value;
      }
    }

    let rows = columns.get(column);

    if (!rows) {
      rows = new WeakMap();
      columns.set(column, rows);
    }

    let context = rows.get(row);

    if (!context) {
      context = constructCell(column, row, column.table).getContext();
      rows.set(row, context);
    }

    return context;
  };
};
