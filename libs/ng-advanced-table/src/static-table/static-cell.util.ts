import { reflectComponentType, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column, Row } from '../common/table-features.type';
import type { NatTableCellErrorHost } from '../domain-logic/table-cell-errors.service';
import { reportCellError } from '../domain-logic/table-cell-errors.service';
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

/**
 * A cell callback that only its own row, column and signals can change. The
 * table reads tones itself, so they need a template pass for each row.
 */
export const isCallbackField = <TData extends RowData>({ columnDef }: Column<TData>): boolean =>
  typeof columnDef.cell === 'function' && !columnDef.meta?.cellTone;

/** Whether rows with this column gain from a component boundary around their cells. */
export const needsComponentRow = <TData extends RowData>(column: Column<TData>): boolean =>
  !!column.columnDef.meta?.staticValueComponent || (isCallbackField(column) && !hasDefaultCell(column));

/** Stands in for a value whose accessor threw. It differs from every real value and renders as nothing. */
export const failedValue = { toString: (): string => '' };

// A row component must not subscribe to the entire model through getValue.
// The record and column plan already invalidate immutable direct accessors.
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

// The cached slots only hold primitive or failed values. An equal prefix needs no
// type checks. After the first difference, only read and validate the rest.
// `read` can take a field from elsewhere. It gets the value shown so far.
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

    same = false;
    values[i] = value;
  }

  slots.values = values;

  return same;
};

/**
 * Share accessor reads with sorting and filtering, including getter-backed
 * records. Only ask TanStack for cells when a renderer needs the canonical
 * cell identity or the default treatment of nullish and non-primitive values.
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
      return value;
    }
  }

  return row.getAllCellsByColumnId()[id].getContext();
};

/**
 * The context TanStack passes to a cell callback. Building one through the row
 * creates every cell in it, so leave that until a callback asks for its cell.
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

/**
 * Splits text columns around their row headers, so that a row renders each part
 * without choosing an element per cell. Pinning can move data in front of the
 * headers. Data between two headers has no such split and returns `null`.
 */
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
