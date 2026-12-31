import { flexRenderComponent } from '@tanstack/angular-table';
import type { RowData } from '@tanstack/angular-table';

import type { Column, ColumnDef, HeaderContext } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

import type { NatTableHeaderActionsOptions, NatTableHeaderRenderContent } from '../../common/header-actions.type';
import { resolveNatTableColumnLabel } from '../../utils/column-label.util';
import { NatTableHeaderActions } from './table-header-actions';

/** Not a symbol, because apps that clone columns by their string keys would lose it. */
const NAT_TABLE_HEADER_ACTIONS = 'ɵnatTableHeaderActions';

type NatTableHeaderActionsSource = {
  readonly content: NatTableHeaderRenderContent;
  readonly fallbackId: string;
  readonly options: NatTableHeaderActionsOptions;
};

type NatTableWrappedColumn = { readonly [NAT_TABLE_HEADER_ACTIONS]?: NatTableHeaderActionsSource };

const resolveColumnId = <TData extends RowData>(column: ColumnDef<TData, unknown>): string => {
  if (column.id) {
    return column.id;
  }

  const accessorKey = (column as { readonly accessorKey?: unknown }).accessorKey;

  return typeof accessorKey === 'string' ? accessorKey : 'column';
};

const mergeAccessibilityLabels = (
  globalLabels: NatTableAccessibilityHeaderActionLabels | undefined,
  columnLabels: NatTableAccessibilityHeaderActionLabels | undefined
): NatTableAccessibilityHeaderActionLabels | undefined => {
  if (!globalLabels) {
    return columnLabels;
  }

  if (!columnLabels) {
    return globalLabels;
  }

  return {
    ...globalLabels,
    ...columnLabels
  };
};

const resolveBooleanOption = (columnValue: boolean | undefined, helperValue: boolean | undefined, fallback: boolean): boolean =>
  columnValue ?? helperValue ?? fallback;

const resolveHeaderActionsOptions = <TData extends RowData>(
  column: ColumnDef<TData, unknown>,
  options: NatTableHeaderActionsOptions
): false | NatTableHeaderActionsOptions => {
  const columnOptions = column.meta?.headerActions;

  if (columnOptions === false) {
    return false;
  }

  return {
    sortIndicator: columnOptions?.sortIndicator ?? options.sortIndicator,
    locale: options.locale,
    enableSortActions: resolveBooleanOption(columnOptions?.enableSortActions, options.enableSortActions, true),
    enableColumnPinActions: resolveBooleanOption(columnOptions?.enableColumnPinActions, options.enableColumnPinActions, true),
    enableColumnReorderActions: resolveBooleanOption(
      columnOptions?.enableColumnReorderActions,
      options.enableColumnReorderActions,
      false
    ),
    sortButtonFill: resolveBooleanOption(columnOptions?.sortButtonFill, options.sortButtonFill, false),
    accessibilityLabels: mergeAccessibilityLabels(options.accessibilityLabels, columnOptions?.accessibilityLabels)
  };
};

const resolveTableLocale = <TData extends RowData>(context: HeaderContext<TData, unknown>): string | undefined => {
  const tableMeta = context.table.options.meta as { readonly natTableLocaleId?: unknown } | undefined;

  return typeof tableMeta?.natTableLocaleId === 'string' ? tableMeta.natTableLocaleId : undefined;
};

const resolveHeaderActionLabel = <TData extends RowData>(
  context: HeaderContext<TData, unknown>,
  content: NatTableHeaderRenderContent,
  fallbackId: string
): string => {
  const label = resolveNatTableColumnLabel(context.column.columnDef, context.column.id);

  if (label !== context.column.id || typeof content !== 'string') {
    return label;
  }

  const columnDef: ColumnDef<TData, unknown> = {
    ...context.column.columnDef,
    header: content
  };

  return resolveNatTableColumnLabel(columnDef, fallbackId);
};

const flexRenderOriginalHeader = <TData extends RowData>(
  content: NatTableHeaderRenderContent,
  context: HeaderContext<TData, unknown>
): unknown => {
  if (typeof content !== 'function') {
    return content;
  }

  return content(context as HeaderContext<RowData, unknown>);
};

const resolveSource = <TData extends RowData>({ columnDef, id }: Column<TData, unknown>): NatTableHeaderActionsSource =>
  (columnDef as NatTableWrappedColumn)[NAT_TABLE_HEADER_ACTIONS] ?? {
    content: resolveNatTableColumnLabel(columnDef, id),
    fallbackId: id,
    options: {}
  };

/**
 * Shared by every wrapped column, because a table recreates a header, and so loses its focus, when
 * its `header` is another function.
 */
const renderHeaderActions = <TData extends RowData>(context: HeaderContext<TData, unknown>): unknown => {
  const { columnDef } = context.column;
  const { content, fallbackId, options } = resolveSource(context.column);
  const actionOptions = resolveHeaderActionsOptions(columnDef, options);

  if (actionOptions === false) return flexRenderOriginalHeader(content, context);

  return flexRenderComponent(NatTableHeaderActions, {
    inputs: {
      context: context as HeaderContext<RowData, unknown>,
      content,
      label: resolveHeaderActionLabel(context, content, fallbackId),
      hideLabel: !!columnDef.meta?.hiddenHeaderLabel?.trim(),
      locale: actionOptions.locale ?? resolveTableLocale(context),
      accessibilityLabels: actionOptions.accessibilityLabels,
      sortIndicator: actionOptions.sortIndicator,
      enableSortActions: actionOptions.enableSortActions,
      enableColumnPinActions: actionOptions.enableColumnPinActions,
      enableColumnReorderActions: actionOptions.enableColumnReorderActions,
      sortButtonFill: actionOptions.sortButtonFill
    }
  });
};

const wrapColumnHeader = <TData extends RowData>(
  column: ColumnDef<TData, unknown>,
  options: NatTableHeaderActionsOptions
): ColumnDef<TData, unknown> => {
  // An object spread of the v9 ColumnDef union fails to type-check: an accessor variant requires
  // `accessorFn`.
  const nextColumn = Object.assign({}, column) as ColumnDef<TData, unknown> & {
    columns?: ColumnDef<TData, unknown>[];
  };

  if (nextColumn.columns) {
    nextColumn.columns = nextColumn.columns.map((child: ColumnDef<TData, unknown>) => wrapColumnHeader(child, options));
  }

  const fallbackId = resolveColumnId(nextColumn);
  const originalHeader =
    nextColumn.header === renderHeaderActions
      ? (nextColumn as NatTableWrappedColumn)[NAT_TABLE_HEADER_ACTIONS]?.content
      : (nextColumn.header as NatTableHeaderRenderContent);
  const content = originalHeader ?? resolveNatTableColumnLabel(nextColumn, fallbackId);

  if (nextColumn.meta?.headerActions === false) {
    const optedOutColumn = {
      ...nextColumn,
      header: content
    };

    return optedOutColumn as ColumnDef<TData, unknown>;
  }

  const wrappedColumn = {
    ...nextColumn,
    header: renderHeaderActions,
    [NAT_TABLE_HEADER_ACTIONS]: { content, fallbackId, options }
  };

  return wrappedColumn as ColumnDef<TData, unknown>;
};

/**
 * Wraps column headers, recursively for grouped columns, with the shared sort and column action UI.
 * Applying it repeatedly is safe: wrapped headers are unwrapped first.
 *
 * Set `column.meta.headerActions` to `false` to opt a column out, or to an object to override the
 * options for that column.
 *
 * To toggle an option reactively (e.g. per breakpoint), rebuild the columns inside a `computed()`
 * rather than mutating the wrapped columns in place. Define your own `cell` and `header` functions
 * outside it: a new function starts with new content, which loses the focus and state of the old.
 */
export const withNatTableHeaderActions = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[],
  options: NatTableHeaderActionsOptions = {}
): ColumnDef<TData, unknown>[] => columns.map((column) => wrapColumnHeader(column, options));
