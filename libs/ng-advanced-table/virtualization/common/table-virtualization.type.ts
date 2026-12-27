import type { Signal } from '@angular/core';

import type { NatTableVirtualItem } from 'ng-advanced-table';

export type NatTableVirtualizationOptions = {
  /** In CSS pixels. */
  readonly rowHeight: number;
  /**
   * Extra rows mounted beyond each visible edge of the viewport. The window only remounts once
   * fewer than half of these remain on a scrolled-toward side, so scrolling re-renders in batches.
   * Defaults to `5`.
   */
  readonly overscan?: number;
};

/**
 * The mounted row window, reported by `(virtualRangeChange)`.
 *
 * Indexes are positions in the sorted, filtered and paginated rows the table renders, not in the
 * source `data` array. Both bounds are inclusive; an empty row model reports `startIndex: 0`,
 * `endIndex: -1`, `count: 0`.
 *
 * A fast scroll produces a handful of events rather than one per frame. Intended for
 * fetch-on-approach: compare `endIndex` against the loaded row count and start the next page before
 * the reader reaches it.
 */
export type NatTableVirtualRangeChange = {
  readonly startIndex: number;
  readonly endIndex: number;
  readonly count: number;
};

/** Half-open: `[start, end)`. */
export type NatTableVirtualRange = {
  readonly start: number;
  readonly end: number;
};

export type NatTableVirtualRangeContext = {
  /** Offset from the top of the body rows, in CSS pixels, never negative. */
  readonly scrollOffset: number;
  /** Height of the scrollable table region, in CSS pixels. */
  readonly viewportSize: number;
  /** In CSS pixels, greater than zero. */
  readonly rowHeight: number;
  readonly rowCount: number;
  /** Carried for overscan hysteresis. */
  readonly currentRange: NatTableVirtualRange;
  /** A non-negative integer. */
  readonly overscan: number;
  /**
   * Running count of sub-header rows rendered at or before each data row, by page index. Empty when
   * the table renders no sub-headers. Data row `i` sits at slot `i + subHeaderOffsets[i]` of the
   * fixed row grid.
   */
  readonly subHeaderOffsets: readonly number[];
};

export type NatTableScrollTargetContext = {
  readonly align: 'start' | 'end' | 'auto';
  readonly scrollTop: number;
  /** In region scroll coordinates. */
  readonly rowTop: number;
  readonly rowHeight: number;
  /** `0` when the header does not stick. */
  readonly stickyOverlayHeight: number;
  readonly viewportHeight: number;
};

export type NatTableVirtualizerController = {
  readonly items: Signal<readonly NatTableVirtualItem[]>;
  readonly rowHeight: Signal<number>;
  /** The remote total under remote windowing, else the row model. */
  readonly rowCount: Signal<number>;
  /** Logical index of the first loaded row; `0` outside remote windowing. */
  readonly rowWindowOffset: Signal<number>;
  measure(): void;
  scrollToIndex(index: number, options?: { readonly align?: 'start' | 'end' | 'auto' }): void;
  scrollToOffset(offset: number): void;
};

export type NatTableVirtualNavigationRequest = {
  /** `null` for the always-mounted first header row. */
  readonly rowIndex: number | null;
  readonly columnId: string;
  readonly align: 'start' | 'end' | 'auto';
};
