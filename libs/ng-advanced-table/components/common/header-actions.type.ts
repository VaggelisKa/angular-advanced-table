import type { FlexRenderContent, RowData } from '@tanstack/angular-table';

import type { Column, HeaderContext } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

export type NatTableSortDirection = 'asc' | 'desc' | false;

export type NatTableSortIndicatorContext<TData extends RowData = RowData> = {
  /** Alias for `sortState`, useful for `let-state` style template bindings. */
  readonly $implicit: NatTableSortDirection;
  readonly sortState: NatTableSortDirection;
  readonly ariaSort: 'ascending' | 'descending' | 'none';
  readonly column: Column<TData, unknown>;
  readonly label: string;
};

/**
 * Return a string/number for simple glyph swaps, or a FlexRender-compatible renderer for Angular
 * content, usually via `flexRenderComponent(...)`. The generated sort button still owns sorting,
 * keyboard handling, accessible names and `aria-sort`; this content should stay visual.
 */
export type NatTableSortIndicatorContent =
  | string
  | number
  | ((props: NatTableSortIndicatorContext<RowData>) => FlexRenderContent<NatTableSortIndicatorContext<RowData>>)
  | null
  | undefined;

export type NatTableHeaderRenderContent =
  | string
  | number
  | ((props: HeaderContext<RowData, unknown>) => FlexRenderContent<HeaderContext<RowData, unknown>>)
  | null
  | undefined;

export type NatTableHeaderActionsOptions = {
  /** Replaces the built-in unsorted/ascending/descending glyphs of each sortable column. */
  readonly sortIndicator?: NatTableSortIndicatorContent;
  /** Defaults to the hosting table locale. */
  readonly locale?: string;
  readonly accessibilityLabels?: NatTableAccessibilityHeaderActionLabels;
  /**
   * Removes the built-in sort button/indicator for wrapped columns. Programmatic sorting via
   * `NatGrid.patchState({ sorting })` (or `natTable.table.setSorting(...)` on the underlying
   * TanStack instance) and columnDef-level `enableSorting` are unaffected. Defaults to `true`.
   */
  readonly enableSortActions?: boolean;
  /** Enables left/right pin menu items when the controlled table can pin this column. */
  readonly enableColumnPinActions?: boolean;
  /** Enables Move left / Move right menu items when the controlled table can reorder this column. */
  readonly enableColumnReorderActions?: boolean;
  /**
   * Stretches the sort button's hit area over the whole header cell, so a click anywhere in the
   * header sorts. The column menu button and the resize handle stay on top, and the header can
   * still be dragged to reorder. Defaults to `false`.
   */
  readonly sortButtonFill?: boolean;
};
