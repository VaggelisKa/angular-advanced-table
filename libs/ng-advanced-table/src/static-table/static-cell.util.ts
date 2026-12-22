import type { RowData } from '@tanstack/angular-table';

import type { CellContext, Column, Row } from '../common/table-features.type';
import type { PlainValue } from './static-cell.type';

/** Only TanStack's built-in text renderer can be replaced by interpolation. */
export const isPlainField = <TData extends RowData>({ id, columnDef, table }: Column<TData>): boolean =>
  'accessorKey' in columnDef &&
  columnDef.accessorKey === id &&
  !id.includes('.') &&
  !('accessorFn' in columnDef) &&
  !columnDef.meta?.cellTone &&
  table.options.defaultColumn?.cell === undefined &&
  columnDef.cell === table.getDefaultColumnDef().cell;

type StaticCellContent<TData extends RowData> = PlainValue | CellContext<TData>;

export const isPlainValue = (value: unknown): value is PlainValue =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint';

/**
 * Share accessor reads with sorting and filtering, including getter-backed
 * records. Only ask TanStack for cells when a renderer needs the canonical
 * cell identity or the default treatment of nullish and non-primitive values.
 */
export const readStaticCell = <TData extends RowData>(row: Row<TData>, id: string, plain: boolean): StaticCellContent<TData> => {
  if (plain) {
    const value = row.getValue(id);

    if (isPlainValue(value)) {
      return value;
    }
  }

  return row.getAllCellsByColumnId()[id].getContext();
};
