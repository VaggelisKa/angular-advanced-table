import type { NatTableAccessibilityPaginationAnnouncementContext, NatTableAccessibilityText } from 'ng-advanced-table/locale';

import type { FormatAccessibilityNumber, NatTableRendererKind, TableAccessibilitySnapshot } from '../common/table-a11y.type';

export const getPaginationAnnouncementContext = (
  snapshot: TableAccessibilitySnapshot,
  formatNumber: FormatAccessibilityNumber
): NatTableAccessibilityPaginationAnnouncementContext => {
  const page = snapshot.pagination.pageIndex + 1;
  const pageCount = snapshot.pageCount;
  const pageSize = snapshot.pagination.pageSize;

  return {
    pageIndex: snapshot.pagination.pageIndex,
    pageValue: page,
    pageText: formatNumber(page),
    pageCountValue: pageCount,
    pageCountText: formatNumber(pageCount),
    pageSizeValue: pageSize,
    pageSizeText: formatNumber(pageSize),
    visibleRowsValue: snapshot.visibleRows,
    visibleRowsText: formatNumber(snapshot.visibleRows)
  };
};

export const describePageSizeChange = (
  snapshot: TableAccessibilitySnapshot,
  text: NatTableAccessibilityText,
  formatNumber: FormatAccessibilityNumber,
  renderer: NatTableRendererKind = 'table'
): string => {
  const formatter = (renderer === 'list' ? text.listPageSizeChange : undefined) ?? text.pageSizeChange;
  const context = getPaginationAnnouncementContext(snapshot, formatNumber);

  if (formatter) {
    return formatter(context);
  }

  return '';
};

export const describePageChange = (
  snapshot: TableAccessibilitySnapshot,
  text: NatTableAccessibilityText,
  formatNumber: FormatAccessibilityNumber,
  renderer: NatTableRendererKind = 'table'
): string => {
  const formatter = (renderer === 'list' ? text.listPageChange : undefined) ?? text.pageChange;
  const context = getPaginationAnnouncementContext(snapshot, formatNumber);

  if (formatter) {
    return formatter(context);
  }

  return '';
};
