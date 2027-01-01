import type { NatTableScrollTargetContext } from '../common/table-virtualization.type';

/**
 * 'start' lands the row just below the sticky overlay, 'end' at the viewport bottom, and 'auto'
 * scrolls the minimum needed. `null` when 'auto' finds the row already fully visible.
 */
export const resolveNatTableScrollTarget = (context: NatTableScrollTargetContext): number | null => {
  const { align, scrollTop, rowTop, rowHeight, stickyOverlayHeight, viewportHeight } = context;
  const startTarget = Math.max(0, rowTop - stickyOverlayHeight);
  const endTarget = Math.max(0, rowTop + rowHeight - viewportHeight);

  if (align === 'start') {
    return startTarget;
  }

  if (align === 'end') {
    return endTarget;
  }

  if (rowTop < scrollTop + stickyOverlayHeight) {
    return startTarget;
  }

  return rowTop + rowHeight > scrollTop + viewportHeight ? endTarget : null;
};

export const scrollNatTableCellVerticallyIntoView = (region: HTMLElement, cell: HTMLElement, stickyOverlayHeight: number): void => {
  const regionRect = region.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();
  // Under a CSS transform only the rects are scaled.
  const scale = regionRect.height / region.offsetHeight || 1;
  const target = resolveNatTableScrollTarget({
    align: 'auto',
    scrollTop: region.scrollTop,
    rowTop: (cellRect.top - regionRect.top) / scale - region.clientTop + region.scrollTop,
    // Shows the start of a cell that does not fit.
    rowHeight: Math.min(cellRect.height / scale, region.clientHeight - stickyOverlayHeight),
    stickyOverlayHeight,
    viewportHeight: region.clientHeight
  });

  if (target !== null) {
    region.scrollTop = target;
  }
};
