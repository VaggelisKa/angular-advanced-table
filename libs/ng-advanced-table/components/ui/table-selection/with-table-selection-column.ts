import { flexRenderComponent } from '@tanstack/angular-table';
import type { FlexRenderComponent, RowData } from '@tanstack/angular-table';

import type { CellContext, Column, ColumnDef, HeaderContext, Row, Table } from 'ng-advanced-table';

import { SELECTION_COLUMN_ID } from '../../common/selection.const';
import type { NatTableSelectionColumnOptions } from '../../common/selection.type';
import { NatTableSelectionCheckbox } from './table-selection';

/** Not a symbol, because apps that clone columns by their string keys would lose it. */
const NAT_TABLE_SELECTION_OPTIONS = 'ɵnatTableSelectionOptions';

type NatTableSelectionColumn<TData extends RowData> = {
  readonly [NAT_TABLE_SELECTION_OPTIONS]?: NatTableSelectionColumnOptions<TData>;
};

const selectAllCheckbox = <TData extends RowData>(
  { table }: HeaderContext<TData, unknown>,
  options: NatTableSelectionColumnOptions<TData>
): FlexRenderComponent<NatTableSelectionCheckbox> =>
  flexRenderComponent(NatTableSelectionCheckbox, {
    inputs: {
      mode: 'all',
      table: table as Table<RowData>,
      ariaLabel: options.selectAllAriaLabel ?? '',
      label: options.label ?? ''
    }
  });

const rowCheckbox = <TData extends RowData>(
  { row, table }: CellContext<TData, unknown>,
  options: NatTableSelectionColumnOptions<TData>
): FlexRenderComponent<NatTableSelectionCheckbox> =>
  flexRenderComponent(NatTableSelectionCheckbox, {
    inputs: {
      mode: 'row',
      table: table as Table<RowData>,
      row: row as Row<RowData>,
      ariaLabel: options.selectRowAriaLabel?.(row) ?? ''
    }
  });

const optionsOf = <TData extends RowData>({ columnDef }: Column<TData, unknown>): NatTableSelectionColumnOptions<TData> =>
  (columnDef as NatTableSelectionColumn<TData>)[NAT_TABLE_SELECTION_OPTIONS] ?? {};

/**
 * Both are shared by every column list, because a table recreates what another `header` or `cell`
 * function rendered. They read the options on each call, because a label can arrive later.
 */
const sharedHeader = <TData extends RowData>(context: HeaderContext<TData, unknown>): FlexRenderComponent<NatTableSelectionCheckbox> =>
  selectAllCheckbox(context, optionsOf(context.column));

const sharedCell = <TData extends RowData>(context: CellContext<TData, unknown>): FlexRenderComponent<NatTableSelectionCheckbox> =>
  rowCheckbox(context, optionsOf(context.column));

/**
 * Prepends a leading selection column with a select-all header checkbox and a per-row checkbox.
 * Pair with `<nat-grid [enableRowSelection]="true">`. Pass explicit label options only to override
 * the active locale.
 *
 * `withNatTableHeaderActions` adds no pin or move menu to this column, unless its
 * `meta.headerActions` is replaced.
 */
export const withNatTableSelectionColumn = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[],
  options: NatTableSelectionColumnOptions<TData> = {}
): ColumnDef<TData, unknown>[] => {
  const columnId = options.columnId ?? SELECTION_COLUMN_ID;
  // Not shared, because an app may copy them into a column of its own, without the options.
  const ownHeader = (context: HeaderContext<TData, unknown>): FlexRenderComponent<NatTableSelectionCheckbox> =>
    selectAllCheckbox(context, options);
  const ownCell = (context: CellContext<TData, unknown>): FlexRenderComponent<NatTableSelectionCheckbox> =>
    rowCheckbox(context, options);

  const selectionColumn: ColumnDef<TData, unknown> & NatTableSelectionColumn<TData> = {
    id: columnId,
    size: options.size ?? 48,
    minSize: 44,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    enableGlobalFilter: false,
    enablePinning: options.enablePinning ?? true,
    meta: {
      ...(options.label !== undefined ? { label: options.label } : {}),
      rowActivation: options.rowActivation ?? false,
      headerActions: { enableColumnPinActions: false, enableColumnReorderActions: false }
    },
    header: options.selectAllAriaLabel || options.label ? ownHeader : sharedHeader,
    cell: options.selectRowAriaLabel ? ownCell : sharedCell,
    [NAT_TABLE_SELECTION_OPTIONS]: options
  };

  return [selectionColumn, ...columns];
};
