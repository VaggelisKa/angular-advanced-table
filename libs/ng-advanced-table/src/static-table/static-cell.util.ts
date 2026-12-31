import { reflectComponentType, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column, Row } from '../common/table-features.type';
import type { NatTableCellErrorHost } from '../domain-logic/table-cell-errors.service';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import type { CellStyle } from './static-cell-style.util';
import type { PlainValue, PlannedValue, RowPlan } from './static-cell.type';

export const hasDefaultCell = <TData extends RowData>({ columnDef, table }: Column<TData>): boolean =>
  table.options.defaultColumn?.cell === undefined && columnDef.cell === table.getDefaultColumnDef().cell;

/** Only TanStack's built-in text renderer can be replaced by interpolation. */
export const isPlainField = <TData extends RowData>(column: Column<TData>): boolean => {
  const { id, columnDef } = column;

  return (
    'accessorKey' in columnDef &&
    columnDef.accessorKey === id &&
    !id.includes('.') &&
    !('accessorFn' in columnDef) &&
    !columnDef.meta?.cellTone &&
    hasDefaultCell(column)
  );
};

/** The table reads tones itself, so they need a template pass for each row. */
export const isCallbackField = <TData extends RowData>({ columnDef }: Column<TData>): boolean =>
  typeof columnDef.cell === 'function' && !columnDef.meta?.cellTone;

export const needsComponentRow = <TData extends RowData>(column: Column<TData>): boolean =>
  !!column.columnDef.meta?.staticValueComponent || (isCallbackField(column) && !hasDefaultCell(column));

/** Differs from every real value and renders as nothing. */
export const failedValue = { toString: (): string => '' };

// A row component must not subscribe to the entire model through getValue: the record and column
// plan already invalidate direct accessors.
export const readField = <TData extends RowData>(
  row: Row<TData>,
  id: string,
  immutable: boolean,
  host: NatTableCellErrorHost
): unknown => {
  try {
    return immutable ? untracked(() => row.getValue(id)) : row.getValue(id);
  } catch (error) {
    reportCellError(host, row, id, error);

    return failedValue;
  }
};

type StaticCellContent<TData extends RowData> = PlainValue | CellContext<TData>;

export const isPlainValue = (value: unknown): value is PlainValue =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint';

// The cached slots only hold primitive or failed values, so an equal prefix needs no type checks.
export const comparePlainValues = <TData extends RowData>(
  row: Row<TData>,
  fields: RowPlan['values'],
  slots: { values: unknown[] | null },
  host: NatTableCellErrorHost,
  read?: (field: PlannedValue, shown: unknown) => unknown
): boolean => {
  const previous = slots.values;

  slots.values = null;

  const values = previous ?? new Array<unknown>(fields.length);
  let same = previous !== null;

  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    let value: unknown = failedValue;

    try {
      value = read ? read(field, values[i]) : row.getValue(field.id);
    } catch (error) {
      reportCellError(host, row, field.id, error);
    }

    if (same && Object.is(value, values[i])) continue;

    if (value !== failedValue && !isPlainValue(value)) return false;

    if (value !== failedValue) cellRecovered(row, field.id);

    same = false;
    values[i] = value;
  }

  slots.values = values;

  return same;
};

/**
 * Only ask TanStack for cells when a renderer needs the canonical cell identity or the default
 * treatment of nullish and non-primitive values.
 */
export const readStaticCell = <TData extends RowData>(
  row: Row<TData>,
  { id, plain }: { readonly id: string; readonly plain: boolean },
  immutable: boolean,
  host: NatTableCellErrorHost
): StaticCellContent<TData> => {
  if (plain) {
    const value = readField(row, id, immutable, host);

    if (value === failedValue) return '';

    if (isPlainValue(value)) {
      cellRecovered(row, id);

      return value;
    }
  }

  return row.getAllCellsByColumnId()[id].getContext();
};

/**
 * Building the context through the row creates every cell in it, so leave that until a callback
 * asks for its cell.
 */
export const cellContext = <TData extends RowData>(row: Row<TData>, column: Column<TData>): CellContext<TData> => {
  const { table } = column;
  const getValue = (): unknown => untracked(() => row.getValue(column.id));

  const context: CellContext<TData> = {
    table,
    column,
    row,
    get cell() {
      return row.getAllCellsByColumnId()[column.id];
    },
    getValue: getValue as CellContext<TData>['getValue'],
    renderValue: (() => getValue() ?? (table.options.renderFallbackValue as unknown)) as CellContext<TData>['renderValue']
  };

  return context;
};

export const staticValueComponent = <TData extends RowData>(column: Column<TData>): NatTableValueComponent | undefined => {
  const component = column.columnDef.meta?.staticValueComponent;

  if (!component || !hasDefaultCell(column)) return undefined;

  if (
    !reflectComponentType(component)?.inputs.some(
      ({ propName, templateName, isSignal }) => isSignal && propName === 'value' && templateName === 'value'
    )
  ) {
    throw new Error('NatTable staticValueComponent requires an unaliased value signal input.');
  }

  return component;
};

type FixedTextField = { readonly id: string; readonly state: TableColumnRenderState; readonly style: CellStyle | null };

/** Data between two row headers has no such split and returns `null`. */
export const planFixedText = <Field extends FixedTextField>(
  fields: readonly Field[]
): { leading: Field[]; headers: Field[]; data: Field[]; fields: Map<string, Field>; styled: boolean } | null => {
  const start = Math.max(
    fields.findIndex(({ state }) => state.rowHeader),
    0
  );
  const size = fields.slice(start).findIndex(({ state }) => !state.rowHeader);
  const end = size < 0 ? fields.length : start + size;

  if (fields.slice(end).some(({ state }) => state.rowHeader)) return null;

  return {
    leading: fields.slice(0, start),
    headers: fields.slice(start, end),
    data: fields.slice(end),
    fields: new Map(fields.map((field) => [field.id, field])),
    styled: fields.some(({ style, state }) => style ?? state.rowActivationAttribute)
  };
};
