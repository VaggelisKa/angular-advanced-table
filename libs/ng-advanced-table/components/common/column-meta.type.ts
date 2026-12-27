import type { CellData, RowData, TableFeatures } from '@tanstack/angular-table';

import type { CellContext, NatTableValueComponent } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

import type { NatTableSortIndicatorContent } from './header-actions.type';
import type { NatTableColumnExportOptions } from './table-export.type';

type NatTableHeaderActionsColumnOptions = {
  readonly sortIndicator?: NatTableSortIndicatorContent;
  readonly accessibilityLabels?: NatTableAccessibilityHeaderActionLabels;
  /**
   * Removes the built-in sort button/indicator for this column. Programmatic sorting and
   * columnDef-level `enableSorting` are unaffected. Defaults to `true`.
   */
  readonly enableSortActions?: boolean;
  readonly enableColumnPinActions?: boolean;
  readonly enableColumnReorderActions?: boolean;
  /**
   * Stretches this column's sort button hit area over the whole header cell, so a click anywhere in
   * the header sorts. Defaults to `false`.
   */
  readonly sortButtonFill?: boolean;
};

/** Mirrors the core contract without exposing a private package to consumers. */
export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessible label used by companion controls when the header is not a string. */
  readonly label?: string;
  /** Visually hidden header label for utility columns where a visible title would be redundant. */
  readonly hiddenHeaderLabel?: string;
  readonly align?: 'start' | 'end';
  /** Marks the body cell for this column as the row header announced by screen readers. */
  readonly rowHeader?: boolean;
  /** Static table only. Bind the accessor to a component's unaliased `value` signal input. */
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  /**
   * Overrides the surface `enableReordering` for this column (drag, keyboard and Move buttons).
   * `false` only blocks grabbing this column; a neighbor reordered past it can still displace it.
   */
  readonly reorderable?: boolean;
  /**
   * Set to `false` to exclude the column's body cells from row activation (see core
   * `NatTableColumnMeta`). Defaults to `true`.
   */
  readonly rowActivation?: boolean;
  readonly cellTone?: (context: CellContext<TData, TValue>) => 'positive' | 'negative' | 'neutral' | 'warning' | null;
  /** Pixels or any CSS length. Does not affect header cells. */
  readonly cellHeight?: number | string;
  /** Defaults to 2. `Infinity` disables truncation, and invalid values fall back to 2. */
  readonly cellMaxLines?: number;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerSize?: number | string;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerMinSize?: number | string;
  /** Pixels or any CSS length. Does not affect body cells. */
  readonly headerMaxSize?: number | string;
  readonly export?: NatTableColumnExportOptions<TData, TValue>;
};

// TFeatures is unused but must match TanStack's v9 meta signatures to merge.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/table-core' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation requires interface merging, not a type alias; TFeatures matches the upstream signature
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData
  > extends NatTableColumnMeta<TData, TValue> {
    /**
     * Set to `false` to opt this column out of `withNatTableHeaderActions(...)`, or provide
     * overrides that merge with the helper-level options for this column only.
     */
    readonly headerActions?: false | NatTableHeaderActionsColumnOptions;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */
