import type { NatTableVirtualNavigationRequest } from '../common/table-virtualization.type';
import { lowerBoundBySlot } from './row-window.util';
import { rowGridSlot } from './table-virtualization.util';

const PAGE_DELTAS: Readonly<Record<string, -1 | 1 | undefined>> = {
  PageDown: 1,
  PageUp: -1
};

const ARROW_DELTAS: Readonly<Record<string, -1 | 1 | undefined>> = {
  ArrowDown: 1,
  ArrowUp: -1
};

const clampRowIndex = (index: number, rowCount: number): number => Math.min(Math.max(index, 0), Math.max(rowCount - 1, 0));

const hasAnyModifier = (event: KeyboardEvent): boolean => event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;

type PageNavigationContext = {
  readonly key: string;
  readonly currentRowIndex: number;
  /** Focus is on the sub-header above the current row, one slot up. */
  readonly isSubHeader: boolean;
  readonly currentColumnId: string;
  readonly rowCount: number;
  readonly rowsPerPage: number;
  readonly subHeaderOffsets: readonly number[];
};

type ArrowNavigationContext = Omit<PageNavigationContext, 'rowsPerPage' | 'subHeaderOffsets' | 'isSubHeader'> & {
  readonly mountedRowIndexes: ReadonlySet<number>;
};

const resolveGridEnd = (
  event: KeyboardEvent,
  rowCount: number,
  lastColumnId: string | undefined
): NatTableVirtualNavigationRequest | null => {
  const isGridEnd = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'End';

  return isGridEnd && rowCount > 0 && lastColumnId ? { rowIndex: rowCount - 1, columnId: lastColumnId, align: 'end' } : null;
};

const resolveGridHome = (event: KeyboardEvent, firstColumnId: string | undefined): NatTableVirtualNavigationRequest | null => {
  const isGridHome = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'Home';

  return isGridHome && firstColumnId ? { rowIndex: null, columnId: firstColumnId, align: 'start' } : null;
};

const resolvePageRowIndex = (context: {
  readonly currentRowIndex: number;
  readonly isSubHeader: boolean;
  readonly delta: -1 | 1;
  readonly rowsPerPage: number;
  readonly rowCount: number;
  readonly subHeaderOffsets: readonly number[];
}): number => {
  const { currentRowIndex, isSubHeader, delta, rowsPerPage, rowCount, subHeaderOffsets } = context;
  const currentSlot = rowGridSlot(subHeaderOffsets, currentRowIndex) - (isSubHeader ? 1 : 0);
  const targetSlot = currentSlot + delta * rowsPerPage;
  const targetIndex = lowerBoundBySlot(rowCount, targetSlot, (index) => rowGridSlot(subHeaderOffsets, index));

  // One row up from a group's first row is its sub-header, which resolves back to the same row.
  return clampRowIndex(delta === -1 ? Math.min(targetIndex, currentRowIndex - 1) : targetIndex, rowCount);
};

const resolvePage = (context: PageNavigationContext): NatTableVirtualNavigationRequest | null => {
  const { key, currentRowIndex, isSubHeader, currentColumnId, rowCount, rowsPerPage, subHeaderOffsets } = context;
  const delta = PAGE_DELTAS[key];

  return delta === undefined
    ? null
    : {
        rowIndex: resolvePageRowIndex({ currentRowIndex, isSubHeader, delta, rowsPerPage, rowCount, subHeaderOffsets }),
        columnId: currentColumnId,
        align: 'start'
      };
};

const resolveArrow = (context: ArrowNavigationContext): NatTableVirtualNavigationRequest | null => {
  const { key, currentRowIndex, currentColumnId, mountedRowIndexes, rowCount } = context;
  const delta = ARROW_DELTAS[key];
  const target = delta === undefined ? currentRowIndex : currentRowIndex + delta;

  return delta === undefined || target < 0 || target >= rowCount || mountedRowIndexes.has(target)
    ? null
    : { rowIndex: target, columnId: currentColumnId, align: 'auto' };
};

export const resolveNatTableVirtualNavigation = (config: {
  readonly event: KeyboardEvent;
  readonly currentRowIndex: number | null;
  readonly isSubHeader?: boolean;
  readonly currentColumnId: string;
  readonly firstColumnId: string | undefined;
  readonly lastColumnId: string | undefined;
  readonly mountedRowIndexes: ReadonlySet<number>;
  readonly rowCount: number;
  readonly rowsPerPage: number;
  readonly subHeaderOffsets?: readonly number[];
}): NatTableVirtualNavigationRequest | null => {
  const {
    event,
    currentRowIndex,
    isSubHeader = false,
    currentColumnId,
    firstColumnId,
    lastColumnId,
    mountedRowIndexes,
    rowCount,
    rowsPerPage,
    subHeaderOffsets = []
  } = config;
  const gridEdge = resolveGridHome(event, firstColumnId) ?? resolveGridEnd(event, rowCount, lastColumnId);

  if (gridEdge) {
    return gridEdge;
  }

  if (currentRowIndex === null || hasAnyModifier(event)) {
    return null;
  }

  const page = resolvePage({ key: event.key, currentRowIndex, isSubHeader, currentColumnId, rowCount, rowsPerPage, subHeaderOffsets });

  if (page) {
    return page;
  }

  return resolveArrow({ key: event.key, currentRowIndex, currentColumnId, mountedRowIndexes, rowCount });
};
