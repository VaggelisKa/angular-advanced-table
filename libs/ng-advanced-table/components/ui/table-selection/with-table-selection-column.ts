import { flexRenderComponent } from '@tanstack/angular-table';
import type { FlexRenderComponent, RowData } from '@tanstack/angular-table';

import type { CellContext, ColumnDef, Row, Table } from 'ng-advanced-table';

import { SELECTION_COLUMN_ID } from '../../common/selection.const';
import type { NatTableSelectionColumnOptions } from '../../common/selection.type';
import { NatTableSelectionCheckbox } from './table-selection';

const rowCheckbox = <TData extends RowData>(
  { row, table }: CellContext<TData, unknown>,
  ariaLabel: string
): FlexRenderComponent<NatTableSelectionCheckbox> =>
  flexRenderComponent(NatTableSelectionCheckbox, {
    inputs: { mode: 'row', table: table as Table<RowData>, row: row as Row<RowData>, ariaLabel }
  });

/** Shared by every column list, because a table recreates the cells of a column whose `cell` is another function. */
const localeLabelCell = <TData extends RowData>(
  context: CellContext<TData, unknown>
): FlexRenderComponent<NatTableSelectionCheckbox> => rowCheckbox(context, '');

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
  const ownLabelCell = (context: CellContext<TData, unknown>): FlexRenderComponent<NatTableSelectionCheckbox> =>
    rowCheckbox(context, options.selectRowAriaLabel?.(context.row) ?? '');

  const selectionColumn: ColumnDef<TData, unknown> = {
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
    header: (context) =>
      flexRenderComponent(NatTableSelectionCheckbox, {
        inputs: {
          mode: 'all',
          table: context.table as Table<RowData>,
          ariaLabel: options.selectAllAriaLabel ?? '',
          label: options.label ?? ''
        }
      }),
    cell: options.selectRowAriaLabel ? ownLabelCell : localeLabelCell
  };

  return [selectionColumn, ...columns];
};
