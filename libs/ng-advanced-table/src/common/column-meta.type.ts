import type { InputSignal, Signal, Type } from '@angular/core';

import type { CellData, RowData, TableFeatures } from '@tanstack/angular-table';

import type { NatTableColumnReorderResult } from './column-render.type';
import type { CellContext, Column, Row } from './table-features.type';

/**
 * When a heterogeneous column array erases TValue, keep Angular's input brands but allow any input
 * value type.
 */
export type NatTableValueComponent<TValue = unknown> = Type<{
  readonly value: unknown extends TValue
    ? Signal<unknown> & Omit<InputSignal<unknown>, keyof Signal<unknown>>
    : InputSignal<TValue> | InputSignal<TValue | undefined>;
}>;

export type NatTableCellTone = 'positive' | 'negative' | 'neutral' | 'warning';

export type NatTableColumnMoveDirection = 'left' | 'right';

type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  readonly row: Row<TData>;
  readonly column: Column<TData, TValue>;
  /** Raw value resolved from the row and column before export-specific normalization. */
  readonly value: TValue;
};

type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  /** Whether the column participates in table export. Accessor columns opt in by default. */
  readonly enabled?: boolean;
  /** Defaults to column labels and identifiers. */
  readonly header?: string;
  /** Defaults to the raw accessor value. */
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => unknown;
};

export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessible label used by companion controls when the header is not a string. */
  readonly label?: string;
  /** Visually hidden header label for utility columns where a visible title would be redundant. */
  readonly hiddenHeaderLabel?: string;
  readonly align?: 'start' | 'end';
  /** Marks the body cell for this column as the row header announced by screen readers. */
  readonly rowHeader?: boolean;
  /** Static table only. Bind the accessor to a component's unaliased `value` input. Explicit cell renderers and templates take precedence. */
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  /**
   * Overrides the surface `enableReordering` for this column (drag, keyboard and Move buttons).
   * `false` only blocks grabbing this column; a neighbor reordered past it can still displace it.
   */
  readonly reorderable?: boolean;
  /**
   * Set to `false` so that a click or Enter/Space anywhere inside this column's body cells no
   * longer emits `rowActivate`. Use it on action columns, so that the padding around a cell button
   * is not a second, larger row target (WCAG 2.5.8 target spacing). Defaults to `true`.
   */
  readonly rowActivation?: boolean;
  readonly cellTone?: (context: CellContext<TData, TValue>) => NatTableCellTone | null;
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
  // Declaration merging needs an `interface`.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-empty-interface
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData
  > extends NatTableColumnMeta<TData, TValue> {}

  // Declaration merging needs an `interface`, and `TData` has to match the upstream signature.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    readonly natTableLocaleId?: string;
    /**
     * Returns whether a visible column can move within its current pinned region. `'left'` is toward
     * the first column, which is to the right in a right-to-left table.
     */
    readonly natTableCanMoveColumn?: (columnId: string, direction: NatTableColumnMoveDirection) => boolean;
    /**
     * `NatGrid` then scrolls its header into view. Returns null if no move occurred. `'left'` is
     * toward the first column, which is to the right in a right-to-left table.
     */
    readonly natTableMoveColumn?: (columnId: string, direction: NatTableColumnMoveDirection) => NatTableColumnReorderResult | null;
    /** Per-column enableSorting overrides. */
    readonly natTableSortingEnabled?: boolean;
    /** Its forced primary sort is hidden from sort UI. */
    readonly natTableSubHeaderColumnId?: string | null;
    /** Per-column enablePinning overrides. */
    readonly natTablePinningEnabled?: boolean;
    /**
     * Set when the logical row count exceeds the loaded rows, so that companion controls can tell
     * that the core row model holds only a loaded window.
     */
    readonly natTableRemoteRowCount?: number | null;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */
