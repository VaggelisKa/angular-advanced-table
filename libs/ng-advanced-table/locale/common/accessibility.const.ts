import {
  listColumnVisibilityChange,
  listKeyboardInstructions,
  listPageChange,
  listPageSizeChange,
  listSubHeaderRow,
  listSummary
} from './accessibility-list.const';
import type { NatTableIntl, NatTableLocalesMap } from './accessibility.type';
import { DEFAULT_NUMBER_FORMATTER } from './locale-formatter.const';
import { NAT_EN_LOCALE_ID } from './locale-id.const';
import { pluralize } from './pluralize.const';

const describeColumnZone = (zone: 'left' | 'center' | 'right'): string => {
  if (zone === 'left') {
    return 'left pinned';
  }

  if (zone === 'right') {
    return 'right pinned';
  }

  return 'unpinned';
};

const resizeBoundSuffix = (atMinimum?: boolean, atMaximum?: boolean): string => {
  if (atMinimum) {
    return ' (minimum)';
  }

  if (atMaximum) {
    return ' (maximum)';
  }

  return '';
};

export const NAT_EN_LOCALE_LABELS: NatTableIntl = {
  accessibilityText: {
    listSubHeaderRow,
    listKeyboardInstructions,
    listSummary,
    listColumnVisibilityChange,
    listPageSizeChange,
    listPageChange,
    keyboardInstructions:
      'Use arrow keys to move between cells. A cell whose only content is one control that does not need arrow keys focuses it directly. ' +
      'Elsewhere, press Enter to use the controls in a cell, Tab and Shift+Tab to move between them, ' +
      'and Escape to return to the cell.',
    emptyState: 'No rows match the current view.',
    loadingState: 'Loading rows.',
    errorState: 'Rows could not be loaded.',
    reorderKeyboardInstructions:
      'Press Control+Shift with Left or Right Arrow to reorder a column within its pinned region. Use Command on macOS.',
    resizeKeyboardInstructions:
      'Press Alt with Left or Right Arrow to resize a column, or Alt with Home or End for its minimum or maximum width.',
    tableSummary: ({
      pageCountText,
      pageText,
      paginationState,
      totalRowsValue,
      totalRowsText,
      visibleColumnsValue,
      visibleColumnsText,
      visibleRowsValue,
      visibleRowsText
    }) => {
      let summary: string;

      // "Showing x of y" also covers paginated pages and remote windows, so that the summary never
      // contradicts the grid's aria-rowcount.
      if (visibleRowsValue === 0) {
        summary = `No rows shown. ${visibleColumnsText} visible ${pluralize('column', visibleColumnsValue)}.`;
      } else if (totalRowsValue !== visibleRowsValue) {
        summary = `Showing ${visibleRowsText} of ${totalRowsText} ${pluralize(
          'row',
          totalRowsValue
        )}, ${visibleColumnsText} visible ${pluralize('column', visibleColumnsValue)}.`;
      } else {
        summary = `Showing ${visibleRowsText} ${pluralize(
          'row',
          visibleRowsValue
        )}, ${visibleColumnsText} visible ${pluralize('column', visibleColumnsValue)}.`;
      }

      if (paginationState === 'enabled') {
        summary += ` Page ${pageText} of ${pageCountText}.`;
      }

      return summary;
    },
    sortingChange: ({ columnLabel, sortState, sortedColumns }) => {
      if (!columnLabel || sortState === 'none') return 'Sorting cleared.';

      if (sortedColumns.length > 1) {
        const parts = sortedColumns.map((column) => `${column.label} ${column.sortState}`);

        return `Sorted by ${parts.slice(0, -1).join(', ')}, then ${parts.at(-1)}.`;
      }

      return `Sorted by ${columnLabel} ${sortState}.`;
    },
    filteringChange: ({ filterState, query, visibleRowsValue, visibleRowsText }) => {
      if (visibleRowsValue === 0) {
        return query ? `No rows match "${query}".` : 'No rows match the current filters.';
      }

      if (query) {
        return `${visibleRowsText} ${pluralize('row', visibleRowsValue)} ${visibleRowsValue === 1 ? 'matches' : 'match'} "${query}".`;
      }

      if (filterState === 'column') {
        return `${visibleRowsText} filtered ${pluralize('row', visibleRowsValue)}.`;
      }

      return `All ${visibleRowsText} ${pluralize('row', visibleRowsValue)}.`;
    },
    columnVisibilityChange: ({ changedColumns, visibleColumnsValue, visibleColumnsText }) => {
      if (changedColumns.length === 1) {
        const [column] = changedColumns;

        return `${column.label} column ${
          column.visibilityState === 'visible' ? 'shown' : 'hidden'
        }. ${visibleColumnsText} visible ${pluralize('column', visibleColumnsValue)}.`;
      }

      return `${visibleColumnsText} visible ${pluralize('column', visibleColumnsValue)}.`;
    },
    pageSizeChange: ({ pageCountText, pageSizeValue, pageSizeText, pageText }) =>
      `${pageSizeText} ${pluralize('row', pageSizeValue)} per page. Page ${pageText} of ${pageCountText}.`,
    pageChange: ({ pageCountText, pageText, visibleRowsValue, visibleRowsText }) =>
      `Page ${pageText} of ${pageCountText}. ${visibleRowsText} ${pluralize('row', visibleRowsValue)} shown.`,
    columnReorder: ({ label, positionText, totalText, zone }) =>
      `${label} column moved to position ${positionText} of ${totalText}, ${describeColumnZone(zone)}.`,
    columnResize: ({ label, widthText, atMinimum, atMaximum }) =>
      `${label} column width ${widthText} pixels${resizeBoundSuffix(atMinimum, atMaximum)}.`,
    selectionChange: ({ selectedCountValue, selectedCountText, totalRowsValue, totalRowsText }) => {
      if (selectedCountValue === 0) {
        return 'Selection cleared.';
      }

      if (selectedCountValue >= totalRowsValue && totalRowsValue > 0) {
        return `All ${totalRowsText} ${pluralize('row', totalRowsValue)} selected.`;
      }

      return `${selectedCountText} ${pluralize('row', selectedCountValue)} selected.`;
    },
    subHeaderRow: ({ valueText, rowCountValue, rowCountText }) => {
      const groupLabel = valueText.trim() ? `${valueText} group` : 'Group';

      return `${groupLabel}, ${rowCountText} ${pluralize('row', rowCountValue)}.`;
    },
    // No position: aria-rowindex/aria-rowcount already announce it, counted with the header row, so
    // a position here would read out a second, off-by-one number.
    placeholderRow: () => 'Loading.',
    shortcutLabel: ({ label, shortcutText }) => `${label} (Shortcut: ${shortcutText})`
  },
  formatNumber: DEFAULT_NUMBER_FORMATTER
};

/**
 * English only. An app registers the translated dictionaries it uses with
 * `provideNatTableLocales()`, so that it bundles no others.
 */
export const NAT_TABLE_BUILT_IN_LOCALES: NatTableLocalesMap = {
  [NAT_EN_LOCALE_ID]: NAT_EN_LOCALE_LABELS
};
