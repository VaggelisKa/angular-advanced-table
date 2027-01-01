import type { Signal } from '@angular/core';

export type NatTableNumberFormatter = (value: number, options?: Intl.NumberFormatOptions, locale?: string) => string;

export type NatTableAccessibilitySummaryContext = {
  readonly visibleRowsValue: number;
  readonly visibleRowsText: string;
  /** Total rows before filtering and pagination. */
  readonly totalRowsValue: number;
  readonly totalRowsText: string;
  readonly visibleColumnsValue: number;
  readonly visibleColumnsText: string;
  /** Zero-based. */
  readonly pageIndex: number;
  /** One-based. */
  readonly pageValue: number;
  readonly pageText: string;
  readonly pageCountValue: number;
  readonly pageCountText: string;
  readonly filterState: 'filtered' | 'unfiltered';
  readonly paginationState: 'enabled' | 'disabled';
};

type NatTableAccessibilitySortingAnnouncementEntry = {
  readonly id: string;
  readonly label: string;
  readonly sortState: 'ascending' | 'descending';
};

export type NatTableAccessibilitySortingAnnouncementContext = {
  /** `null` when sorting is cleared. */
  readonly columnId: string | null;
  readonly columnLabel: string | null;
  readonly sortState: 'ascending' | 'descending' | 'none';
  /** In priority order; more than one during a multi-sort. */
  readonly sortedColumns: readonly NatTableAccessibilitySortingAnnouncementEntry[];
};

export type NatTableAccessibilityFilteringAnnouncementContext = {
  /** Trimmed. */
  readonly query: string;
  readonly filterState: 'none' | 'global' | 'column' | 'global-and-column';
  /** Rows rendered after filtering and pagination. */
  readonly visibleRowsValue: number;
  readonly visibleRowsText: string;
  /** Total rows before filtering. */
  readonly totalRowsValue: number;
  readonly totalRowsText: string;
};

export type NatTableAccessibilityColumnVisibilityAnnouncementChange = {
  readonly id: string;
  readonly label: string;
  readonly visibilityState: 'visible' | 'hidden';
};

export type NatTableAccessibilityColumnVisibilityAnnouncementContext = {
  /** Columns whose visibility changed in the last update. */
  readonly changedColumns: readonly NatTableAccessibilityColumnVisibilityAnnouncementChange[];
  readonly visibleColumnsValue: number;
  readonly visibleColumnsText: string;
  readonly totalColumnsValue: number;
  readonly totalColumnsText: string;
};

export type NatTableAccessibilityPaginationAnnouncementContext = {
  /** Zero-based. */
  readonly pageIndex: number;
  /** One-based. */
  readonly pageValue: number;
  readonly pageText: string;
  readonly pageCountValue: number;
  readonly pageCountText: string;
  readonly pageSizeValue: number;
  readonly pageSizeText: string;
  readonly visibleRowsValue: number;
  readonly visibleRowsText: string;
};

export type NatTableAccessibilityColumnReorderAnnouncementContext = {
  readonly columnId: string;
  readonly label: string;
  /** A side of the screen, also in a right-to-left table. */
  readonly zone: 'left' | 'center' | 'right';
  /** One-based position within the zone after the move. */
  readonly positionValue: number;
  readonly positionText: string;
  /** Visible columns in the zone. */
  readonly totalValue: number;
  readonly totalText: string;
};

export type NatTableAccessibilityColumnResizeAnnouncementContext = {
  readonly columnId: string;
  readonly label: string;
  /** In CSS pixels. */
  readonly widthValue: number;
  readonly widthText: string;
  /** Whether the width sits on the column's minimum resize bound. */
  readonly atMinimum?: boolean;
  /** Whether the width sits on the column's maximum resize bound. */
  readonly atMaximum?: boolean;
};

export type NatTableAccessibilitySubHeaderContext = {
  readonly value: unknown;
  /** Empty for null and undefined. */
  readonly valueText: string;
  /** Rows in the group across the filtered dataset, ignoring pagination. */
  readonly rowCountValue: number;
  readonly rowCountText: string;
};

export type NatTableAccessibilityRowPlaceholderContext = {
  /** One-based absolute position of the placeholder row in the represented dataset. */
  readonly positionValue: number;
  readonly positionText: string;
  /** Total logical rows the grid represents. */
  readonly totalRowsValue: number;
  readonly totalRowsText: string;
};

export type NatTableAccessibilitySelectionAnnouncementContext = {
  readonly selectedCountValue: number;
  readonly selectedCountText: string;
  /** Total rows supplied to the table. */
  readonly totalRowsValue: number;
  readonly totalRowsText: string;
};

export type NatTableAccessibilityShortcutLabelContext = {
  /** The control's own accessible name (its `aria-label`, or its text). */
  readonly label: string;
  /** As written to `aria-keyshortcuts`, for example `Shift+ArrowLeft`. */
  readonly shortcutText: string;
};

export type NatTableAccessibilityText = {
  /** Announced through `aria-describedby` when the grid receives focus. An empty string suppresses it. */
  readonly description?: string;
  /** Falls back to the active locale. An empty string suppresses the instructions. */
  readonly keyboardInstructions?: string;
  /**
   * Announced when a list renders with composite item navigation enabled. Falls back to
   * `keyboardInstructions` when only that one is overridden.
   */
  readonly listKeyboardInstructions?: string;
  /** Visible in the body, not only announced. Falls back to the active locale. */
  readonly emptyState?: string;
  /** Visible in the body, not only announced. Falls back to the active locale. */
  readonly loadingState?: string;
  /** Visible in the body, not only announced. Falls back to the active locale. */
  readonly errorState?: string;
  /** Appended when column reordering is enabled. */
  readonly reorderKeyboardInstructions?: string;
  /** Appended when column resizing is enabled. */
  readonly resizeKeyboardInstructions?: string;
  /** Announced through `aria-describedby`. */
  readonly tableSummary?: (context: NatTableAccessibilitySummaryContext) => string;
  /** The list variant of `tableSummary`: items and fields rather than rows and columns. */
  readonly listSummary?: (context: NatTableAccessibilitySummaryContext) => string;
  readonly sortingChange?: (context: NatTableAccessibilitySortingAnnouncementContext) => string;
  readonly filteringChange?: (context: NatTableAccessibilityFilteringAnnouncementContext) => string;
  readonly columnVisibilityChange?: (context: NatTableAccessibilityColumnVisibilityAnnouncementContext) => string;
  readonly listColumnVisibilityChange?: (context: NatTableAccessibilityColumnVisibilityAnnouncementContext) => string;
  readonly listPageSizeChange?: (context: NatTableAccessibilityPaginationAnnouncementContext) => string;
  readonly listPageChange?: (context: NatTableAccessibilityPaginationAnnouncementContext) => string;
  readonly pageSizeChange?: (context: NatTableAccessibilityPaginationAnnouncementContext) => string;
  readonly pageChange?: (context: NatTableAccessibilityPaginationAnnouncementContext) => string;
  readonly columnReorder?: (context: NatTableAccessibilityColumnReorderAnnouncementContext) => string;
  readonly columnResize?: (context: NatTableAccessibilityColumnResizeAnnouncementContext) => string;
  readonly selectionChange?: (context: NatTableAccessibilitySelectionAnnouncementContext) => string;
  readonly subHeaderRow?: (context: NatTableAccessibilitySubHeaderContext) => string;
  /** Screen-reader text for a logical row the table has not loaded (remote windowing). */
  readonly placeholderRow?: (context: NatTableAccessibilityRowPlaceholderContext) => string;
  readonly listSubHeaderRow?: (context: NatTableAccessibilitySubHeaderContext) => string;
  /**
   * Accessible name `natHotkeyA11y` writes for a control that has a keyboard shortcut, combining
   * the control's own label with the shortcut text.
   */
  readonly shortcutLabel?: (context: NatTableAccessibilityShortcutLabelContext) => string;
};

export type NatTableIntl = {
  readonly accessibilityText?: NatTableAccessibilityText;
  /** Used for the `...Text` fields passed to the formatters. */
  readonly formatNumber?: NatTableNumberFormatter;
};

export type NatTableIntlConfig = {
  readonly locales?: Record<string, NatTableIntl>;
};

export type NatTableIntlStaticProviderConfig = NatTableIntl | NatTableIntlConfig;

export type NatTableIntlProviderSource = NatTableIntlStaticProviderConfig | Signal<NatTableIntlStaticProviderConfig>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableIntlProviderFactory = () => NatTableIntlProviderSource;

export type NatTableIntlProviderConfig = NatTableIntlProviderSource | NatTableIntlProviderFactory;

export type NatTableLocalesMap = Record<string, NatTableIntl>;

export type NatTableLocalesProviderSource = NatTableLocalesMap | Signal<NatTableLocalesMap>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableLocalesProviderFactory = () => NatTableLocalesProviderSource;

export type NatTableLocalesProviderConfig = NatTableLocalesProviderSource | NatTableLocalesProviderFactory;
