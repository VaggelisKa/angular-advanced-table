import { reflectComponentType, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column, Row } from '../common/table-features.type';
import { normalizeCellMaxLines } from '../utils/column-def.util';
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

// A row component must not subscribe to the entire model through getValue.
// The record and column plan already invalidate immutable direct accessors.
export const readField = <TData extends RowData>(row: Row<TData>, id: string, immutable: boolean): unknown =>
  immutable ? untracked(() => row.getValue(id)) : row.getValue(id);

type StaticCellContent<TData extends RowData> = PlainValue | CellContext<TData>;

export const isPlainValue = (value: unknown): value is PlainValue =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint';

// The cached slots only hold primitive values. An equal prefix needs no
// type checks. After the first difference, only read and validate the rest.
// `read` can take a field from elsewhere. It gets the value shown so far.
export const comparePlainValues = <TData extends RowData>(
  row: Row<TData>,
  fields: RowPlan['values'],
  slots: { values: PlainValue[] | null },
  read?: (field: PlannedValue, shown: PlainValue | undefined) => unknown
): boolean => {
  const previous = slots.values;

  slots.values = null;

  const values = previous ?? new Array<PlainValue>(fields.length);
  let same = previous !== null;

  for (let i = 0; i < fields.length; i++) {
    const value = read ? read(fields[i], values[i]) : row.getValue(fields[i].id);

    if (same && Object.is(value, values[i])) continue;

    if (!isPlainValue(value)) return false;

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

// A fixed colgroup already sets the column width. Style cells only for
// independent bounds, sticky insets, heights and explicit line clamps. Without
// a colgroup, any column can gain a width or an inset, so every cell takes
// styles. Otherwise pinning or resizing a column would replace its cells.
export const needsCellStyle = (
  state: TableColumnRenderState,
  hasColgroup: boolean,
  meta?: { readonly cellMaxLines?: number }
): boolean =>
  !hasColgroup ||
  state.pinnedLeft ||
  state.pinnedRight ||
  state.width !== state.minWidth ||
  state.width !== state.maxWidth ||
  state.cellHeight !== null ||
  (meta?.cellMaxLines !== undefined && state.cellMaxLines !== null);

type CellStyle = Readonly<Record<string, string>>;

const cellStyles = new WeakMap<TableColumnRenderState, CellStyle>();

/**
 * The styles that `NatTableBodyCellLayout` binds. Leaves out what is unset, and
 * the default line clamp, which body cells get from their class. Every cell of a
 * column shares one object, which stays the same until the state of the column
 * changes.
 */
export const cellStyle = (state: TableColumnRenderState): CellStyle => {
  const known = cellStyles.get(state);

  if (known) return known;

  const { cellMaxLines, cellHeight, left, right, width, minWidth, maxWidth } = state;
  const styles = {
    '--nat-table-cell-max-lines': cellMaxLines === DEFAULT_CELL_MAX_LINES ? null : cellMaxLines?.toString(),
    height: cellHeight,
    'inset-inline-start': left === null ? null : `${left}px`,
    'inset-inline-end': right === null ? null : `${right}px`,
    width,
    'min-width': minWidth,
    'max-width': maxWidth
  };

  const style = Object.fromEntries(Object.entries(styles).filter((entry): entry is [string, string] => entry[1] != null));

  cellStyles.set(state, style);

  return style;
};

/** Whether a column cuts its cells after some lines, which takes an element around the content. */
export const hasLineLimit = <TData extends RowData>({ columnDef }: Column<TData>): boolean =>
  normalizeCellMaxLines(columnDef.meta?.cellMaxLines ?? DEFAULT_CELL_MAX_LINES) !== null;

type FixedTextField = { readonly state: TableColumnRenderState; readonly styled: boolean };

/**
 * Splits text columns around their row headers, so that a row renders each part
 * without choosing an element per cell. Pinning can move data in front of the
 * headers. Data between two headers has no such split and returns `null`.
 */
export const planFixedText = <Field extends FixedTextField>(
  fields: readonly Field[]
): { leading: Field[]; headers: Field[]; data: Field[]; styled: boolean } | null => {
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
    // The template without styles starts with the headers and has no activation attribute.
    styled: start > 0 || fields.some(({ state, styled }) => styled || state.rowActivationAttribute !== null)
  };
};
