import { reflectComponentType, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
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

// A row component must not subscribe to the entire model through getValue.
// The record and column plan already invalidate immutable direct accessors.
export const readField = <TData extends RowData>(row: Row<TData>, id: string, immutable: boolean): unknown =>
  immutable ? untracked(() => row.getValue(id)) : row.getValue(id);

type StaticCellContent<TData extends RowData> = PlainValue | CellContext<TData>;

export const isPlainValue = (value: unknown): value is PlainValue =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint';

/**
 * Share accessor reads with sorting and filtering, including getter-backed
 * records. Only ask TanStack for cells when a renderer needs the canonical
 * cell identity or the default treatment of nullish and non-primitive values.
 */
export const readStaticCell = <TData extends RowData>(
  row: Row<TData>,
  id: string,
  plain: boolean,
  immutable: boolean
): StaticCellContent<TData> => {
  if (plain) {
    const value = readField(row, id, immutable);

    if (isPlainValue(value)) {
      return value;
    }
  }

  return row.getAllCellsByColumnId()[id].getContext();
};

export const staticValueComponent = <TData extends RowData>({
  columnDef,
  table
}: Column<TData>): NatTableValueComponent | undefined => {
  const component = columnDef.meta?.staticValueComponent;

  if (!component || table.options.defaultColumn?.cell !== undefined || columnDef.cell !== table.getDefaultColumnDef().cell)
    return undefined;

  if (
    !reflectComponentType(component)?.inputs.some(
      ({ propName, templateName, isSignal }) => isSignal && propName === 'value' && templateName === 'value'
    )
  ) {
    throw new Error('NatTable staticValueComponent requires an unaliased value signal input.');
  }

  return component;
};

// A fixed colgroup already sets these widths. Keep the directive for
// independent bounds, sticky insets, heights and explicit line clamps.
export const usesColgroupOnly = (state: TableColumnRenderState, meta?: { readonly cellMaxLines?: number }): boolean =>
  !state.pinnedLeft &&
  !state.pinnedRight &&
  state.width === state.minWidth &&
  state.width === state.maxWidth &&
  state.cellHeight === null &&
  meta?.cellMaxLines === undefined;
