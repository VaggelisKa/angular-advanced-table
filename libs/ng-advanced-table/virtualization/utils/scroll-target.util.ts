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
  const { top, height } = cell.getBoundingClientRect();
  const target = resolveNatTableScrollTarget({
    align: 'auto',
    scrollTop: region.scrollTop,
    rowTop: top - region.getBoundingClientRect().top - region.clientTop + region.scrollTop,
    rowHeight: height,
    stickyOverlayHeight,
    viewportHeight: region.clientHeight
  });

  if (target !== null) {
    region.scrollTop = target;
  }
};
