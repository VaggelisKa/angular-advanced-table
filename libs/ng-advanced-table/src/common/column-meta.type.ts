import type { InputSignal, Signal, Type } from '@angular/core';

import type { CellData, RowData, TableFeatures } from '@tanstack/angular-table';

import type { NatTableColumnReorderResult } from './column-render.type';
import type { CellContext, Column, Row } from './table-features.type';

/**
 * Component for a static accessor column. When a heterogeneous column array
 * erases TValue, keep Angular's input brands but allow any input value type.
 */
export type NatTableValueComponent<TValue = unknown> = Type<{
  readonly value: unknown extends TValue
    ? Signal<unknown> & Omit<InputSignal<unknown>, keyof Signal<unknown>>
    : InputSignal<TValue> | InputSignal<TValue | undefined>;
}>;

/** Semantic tone that can be applied to a rendered body cell. */
export type NatTableCellTone = 'positive' | 'negative' | 'neutral' | 'warning';

/** Horizontal direction used by built-in and custom column-reorder controls. */
export type NatTableColumnMoveDirection = 'left' | 'right';

/** Context passed to column export value callbacks. */
type NatTableColumnExportValueContext<TData extends RowData = RowData, TValue = unknown> = {
  /** Row being exported. */
  readonly row: Row<TData>;
  /** Column being exported. */
  readonly column: Column<TData, TValue>;
  /** Raw value resolved from the row and column before export-specific normalization. */
  readonly value: TValue;
};

/** Export behavior attached to a table column definition. */
type NatTableColumnExportOptions<TData extends RowData = RowData, TValue = unknown> = {
  /** Whether the column participates in table export. Accessor columns opt in by default. */
  readonly enabled?: boolean;
  /** Header text used by export formats. Defaults to column labels and identifiers. */
  readonly header?: string;
  /** Maps a row/column value into an export value. Defaults to the raw accessor value. */
  readonly value?: (context: NatTableColumnExportValueContext<TData, TValue>) => unknown;
};

/**
 * Extra metadata understood by `<nat-grid>` when attached to a TanStack
 * column definition or optional companion UI.
 */
export type NatTableColumnMeta<TData extends RowData = RowData, TValue = unknown> = {
  /** Accessible label used by companion controls when the header is not a string. */
  readonly label?: string;
  /** Visually hidden header label for utility columns where a visible title would be redundant. */
  readonly hiddenHeaderLabel?: string;
  /** Horizontal alignment for header and body cells in the column. */
  readonly align?: 'start' | 'end';
  /** Marks the body cell for this column as the row header announced by screen readers. */
  readonly rowHeader?: boolean;
  /** Static table only. Bind the accessor to a component's unaliased `value` input. Explicit cell renderers and templates take precedence. */
  readonly staticValueComponent?: NatTableValueComponent<TValue>;
  /** Per-column override for the reorder surface enabler (drag, keyboard, Move buttons). When unset, falls back to the surface `enableReordering`: surface on → reorderable unless set to `false`; surface off → not reorderable unless set to `true`. Setting `false` only blocks grabbing this column; a neighbor reordered past it can still displace it. */
  readonly reorderable?: boolean;
  /**
   * Set to `false` to exclude this column's body cells from row activation: a click or Enter/Space
   * that starts anywhere inside the cell (not only on an interactive control) no longer emits
   * `rowActivate`. Use it on action columns so the padding around a cell button is not a second,
   * larger row target (WCAG 2.5.8 target spacing). Defaults to `true`.
   */
  readonly rowActivation?: boolean;
  /** Optional callback that maps a cell to a semantic tone class. */
  readonly cellTone?: (context: CellContext<TData, TValue>) => NatTableCellTone | null;
  /** Optional body-cell height in pixels or any CSS length. Does not affect header cells. */
  readonly cellHeight?: number | string;
  /**
   * Maximum body-cell content lines before truncation. Defaults to 2; set to `Infinity` to disable.
   * Invalid explicit values fall back to 2 lines.
   */
  readonly cellMaxLines?: number;
  /** Optional header-only width in pixels. Does not affect body cells. */
  readonly headerSize?: number | string;
  /** Optional header-only minimum width in pixels. Does not affect body cells. */
  readonly headerMinSize?: number | string;
  /** Optional header-only maximum width in pixels. Does not affect body cells. */
  readonly headerMaxSize?: number | string;
  /** Optional table export behavior for this column. */
  readonly export?: NatTableColumnExportOptions<TData, TValue>;
};

// TFeatures is unused but must match TanStack's v9 meta signatures to merge.
/* eslint-disable @typescript-eslint/no-unused-vars */
declare module '@tanstack/table-core' {
  // Module augmentation must use `interface` (declaration merging); the empty
  // body intentionally inherits every NatTableColumnMeta field.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type, @typescript-eslint/no-empty-interface
  interface ColumnMeta<
    in out TFeatures extends TableFeatures,
    in out TData extends RowData,
    TValue extends CellData = CellData
  > extends NatTableColumnMeta<TData, TValue> {}

  // Module augmentation must use `interface`; `TData` is required to match the
  // upstream signature even though this augmentation does not reference it.
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface TableMeta<in out TFeatures extends TableFeatures, in out TData extends RowData> {
    /** Current table locale id exposed to companion header controls. */
    readonly natTableLocaleId?: string;
    /** Returns whether a visible column can move within its current pinned region. */
    readonly natTableCanMoveColumn?: (columnId: string, direction: NatTableColumnMoveDirection) => boolean;
    /**
     * Moves a visible column within its current pinned region. `NatGrid` then scrolls its header into view.
     * Returns the reorder result, or null if no move occurred.
     */
    readonly natTableMoveColumn?: (columnId: string, direction: NatTableColumnMoveDirection) => NatTableColumnReorderResult | null;
    /** Whether the surface enables sorting; per-column enableSorting overrides. */
    readonly natTableSortingEnabled?: boolean;
    /** Active sub-header column id whose forced primary sort is hidden from sort UI, or null. */
    readonly natTableSubHeaderColumnId?: string | null;
    /** Whether the surface enables pinning; per-column enablePinning overrides. */
    readonly natTablePinningEnabled?: boolean;
    /**
     * Remote windowing: logical row count the grid represents when it exceeds
     * the loaded rows, or `null`/absent otherwise. Lets companion controls
     * detect that the core row model holds only a loaded window.
     */
    readonly natTableRemoteRowCount?: number | null;
  }
}
/* eslint-enable @typescript-eslint/no-unused-vars */
