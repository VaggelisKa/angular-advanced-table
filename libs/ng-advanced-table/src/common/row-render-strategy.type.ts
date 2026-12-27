import type { Signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableSubHeaderItem } from './sub-header.type';
import type { Row } from './table-features.type';

/**
 * Core owns these types so that it can render a partial row window without importing an engine,
 * which keeps that engine out of the bundle of tables that do not virtualize.
 */

/**
 * The index must be a unique in-range integer and the extent, in CSS pixels, must be finite,
 * non-negative and increasing. Core discards invalid and duplicate items.
 */
export type NatTableVirtualItem = {
  readonly index: number;
  readonly start: number;
  readonly end: number;
};

/**
 * Low-level geometry strategy registered by an opt-in body-row renderer.
 *
 * Custom adapters own range retention, cross-window keyboard movement, focus recovery, measurement,
 * lifecycle cleanup and diagnostics. `totalSize` must cover at least one `rowHeight` slot per
 * logical row: invalid or undersized global metrics make core fall back to the full-row renderer.
 */
export type NatTableRowRenderStrategy = {
  readonly items: Signal<readonly NatTableVirtualItem[]>;
  readonly totalSize: Signal<number>;
  readonly rowHeight: Signal<number>;
  /**
   * Remote windowing: the logical row count when the grid spans more rows than the table holds.
   * When non-null, item indexes, `totalSize`, `aria-rowcount` and reported totals are in logical
   * coordinates, and every logical index outside the loaded window renders as a placeholder row.
   *
   * Must derive from strategy configuration only, never from the table's row model, because core
   * reads it while building the TanStack options. Core treats a value below the loaded row count as
   * the loaded row count.
   */
  readonly logicalRowCount?: Signal<number | null>;
  /**
   * Remote windowing: logical index of the first supplied row. Ignored without a `logicalRowCount`.
   * Core clamps it so that the loaded window fits inside the logical extent.
   */
  readonly rowWindowOffset?: Signal<number>;
};

/** Internal: no entry point exports it. */
export type NatTableRenderedDataRow<TData extends RowData> = {
  readonly kind: 'row';
  readonly row: Row<TData>;
  readonly logicalIndex: number;
  readonly beforeSize: number;
  /** See `createBodyRenderPlan`. */
  readonly trackKey?: string;
};

/**
 * A remote windowing gap, rendered as a fixed-height placeholder row.
 *
 * Internal: no entry point exports it.
 */
export type NatTableRenderedPlaceholderRow = {
  readonly kind: 'placeholder';
  readonly logicalIndex: number;
  readonly beforeSize: number;
  /** See `createBodyRenderPlan`. */
  readonly trackKey?: string;
};

/** Internal: no entry point exports it. */
export type NatTableRenderedBodyRow<TData extends RowData> = NatTableRenderedDataRow<TData> | NatTableRenderedPlaceholderRow;

/** Internal: no entry point exports it. */
export type NatTableRenderedSubHeader<TData extends RowData> = NatTableSubHeaderItem<TData> & {
  readonly kind: 'sub-header';
  /** Logical index of the row that opens the group. */
  readonly logicalIndex: number;
  /** Space in front of the group. The row below the sub-header has none of its own. */
  readonly beforeSize: number;
};

/** Internal: no entry point exports it. */
export type NatTableRenderedBodyItem<TData extends RowData> = NatTableRenderedBodyRow<TData> | NatTableRenderedSubHeader<TData>;

/** Internal: no entry point exports it. */
export type NatTableBodyRenderPlan<TData extends RowData> = {
  readonly rows: readonly NatTableRenderedBodyRow<TData>[];
  readonly afterSize: number;
};
