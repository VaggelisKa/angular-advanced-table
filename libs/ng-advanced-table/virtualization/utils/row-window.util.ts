import type { NatTableVirtualRange, NatTableVirtualRangeContext } from '../common/table-virtualization.type';
import { rowBlockStartSlot, rowGridSlot } from './table-virtualization.util';

/**
 * Returns `rowCount` when no row reaches `slot`. `slotOf` must be strictly increasing, which both
 * slot mappings are.
 */
export const lowerBoundBySlot = (rowCount: number, slot: number, slotOf: (index: number) => number): number => {
  let low = 0;
  let high = rowCount;

  while (low < high) {
    const middle = (low + high) >>> 1;

    if (slotOf(middle) < slot) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
};

/**
 * Runs on the fixed-height grid of data and sub-header rows: data row `i` occupies slot
 * `i + subHeaderOffsets[i]`.
 *
 * The mounted window is the visible row span plus `overscan` rows on each side. It is kept as long
 * as at least half the overscan (minimum one row) remains beyond each visible edge, so that
 * scrolling re-renders in batches instead of on every frame.
 */
export const computeNatTableRowWindow = (context: NatTableVirtualRangeContext): NatTableVirtualRange => {
  const { scrollOffset, viewportSize, rowHeight, rowCount, currentRange, overscan, subHeaderOffsets } = context;

  if (rowCount === 0 || rowHeight <= 0) {
    return { start: 0, end: 0 };
  }

  const firstSlot = Math.max(0, Math.floor(scrollOffset / rowHeight));
  const lastSlot = Math.ceil((scrollOffset + viewportSize) / rowHeight);
  const firstVisible = Math.min(
    rowCount - 1,
    lowerBoundBySlot(rowCount, firstSlot, (index) => rowGridSlot(subHeaderOffsets, index))
  );
  // Block starts, not row slots: measuring from the row drops a group opener whose sub-header is
  // the last visible slot, which leaves a blank strip without overscan.
  const lastVisible = Math.max(
    firstVisible + 1,
    Math.min(
      rowCount,
      lowerBoundBySlot(rowCount, lastSlot, (index) => rowBlockStartSlot(subHeaderOffsets, index))
    )
  );
  const keepRows = Math.max(1, Math.floor(overscan / 2));
  // Also unsettled when the window is far wider than the viewport needs, or a shrunken region would
  // keep every mounted row until the reader scrolls past an edge.
  const isSettled =
    currentRange.end <= rowCount &&
    currentRange.end - currentRange.start <= lastVisible - firstVisible + 2 * overscan + keepRows &&
    (currentRange.start === 0 || currentRange.start + keepRows <= firstVisible) &&
    (currentRange.end === rowCount || currentRange.end - keepRows >= lastVisible);

  if (isSettled) {
    return { start: currentRange.start, end: currentRange.end };
  }

  return {
    start: Math.max(0, firstVisible - overscan),
    end: Math.min(rowCount, lastVisible + overscan)
  };
};
