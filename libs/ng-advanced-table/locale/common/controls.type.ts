export type NatTableControlsNumberFormatter = (value: number, options?: Intl.NumberFormatOptions, locale?: string) => string;

export type NatTableAccessibilityPageSizeOptionContext = {
  readonly pageSizeValue: number;
  readonly pageSizeText: string;
  readonly selectionState: 'selected' | 'not-selected';
};

export type NatTableAccessibilityPageSizeLabels = {
  readonly groupAriaLabel?: string;
  readonly pageSizeOptionText?: (context: NatTableAccessibilityPageSizeOptionContext) => string;
  readonly pageSizeOptionAriaLabel?: (context: NatTableAccessibilityPageSizeOptionContext) => string;
};

export type NatTableAccessibilityPagerContext = {
  /** One-based. */
  readonly pageValue: number;
  readonly pageText: string;
  readonly pageCountValue: number;
  readonly pageCountText: string;
};

export type NatTableAccessibilityPagerLabels = {
  readonly groupAriaLabel?: string;
  readonly previousPageAriaLabel?: string;
  readonly nextPageAriaLabel?: string;
  /** Visible text. */
  readonly pageIndicator?: (context: NatTableAccessibilityPagerContext) => string;
};

export type NatTableAccessibilityScrollControlPositionContext = {
  /** In CSS pixels. */
  readonly scrollLeftValue: number;
  readonly scrollLeftText: string;
  /** In CSS pixels. */
  readonly maxScrollLeftValue: number;
  readonly maxScrollLeftText: string;
  /** Rounded, from 0 to 100. */
  readonly percentageValue: number;
  readonly percentageText: string;
};

export type NatTableAccessibilityScrollControlLabels = {
  readonly groupAriaLabel?: string;
  readonly scrollLeftAriaLabel?: string;
  readonly scrollRightAriaLabel?: string;
  readonly scrollPositionAriaLabel?: string;
  /** Visible, and announced for the slider. */
  readonly scrollPositionText?: (context: NatTableAccessibilityScrollControlPositionContext) => string;
};

export type NatTableAccessibilityColumnVisibilitySummaryContext = {
  readonly visibleColumnCountValue: number;
  readonly visibleColumnCountText: string;
  readonly totalColumnCountValue: number;
  readonly totalColumnCountText: string;
};

export type NatTableAccessibilityColumnVisibilityActionContext = {
  readonly columnLabel: string;
  /** Before toggling. */
  readonly visibilityState: 'visible' | 'hidden';
  readonly toggleAction: 'show' | 'hide';
};

export type NatTableAccessibilityColumnVisibilityStateContext = {
  readonly visibilityState: 'visible' | 'hidden';
};

export type NatTableAccessibilityColumnVisibilityLabels = {
  /** Visible text. */
  readonly heading?: string;
  readonly groupAriaLabel?: string;
  /** Visible text. */
  readonly visibilitySummary?: (context: NatTableAccessibilityColumnVisibilitySummaryContext) => string;
  readonly toggleColumnAriaLabel?: (context: NatTableAccessibilityColumnVisibilityActionContext) => string;
  /** Visible text inside each chip. */
  readonly columnState?: (context: NatTableAccessibilityColumnVisibilityStateContext) => string;
};

export type NatTableAccessibilitySelectionRowContext = {
  readonly rowId: string;
};

export type NatTableAccessibilitySelectionLabels = {
  readonly selectAllAriaLabel?: string;
  readonly selectRowAriaLabel?: (context: NatTableAccessibilitySelectionRowContext) => string;
};

export type NatTableAccessibilityHeaderActionSortContext = {
  readonly label: string;
  /** Before toggling. */
  readonly sortState: 'ascending' | 'descending' | 'none';
  /** One-based position in a multi-column sort, or `null` when this column is not sorted. */
  readonly sortPriority: number | null;
  readonly sortCount: number;
};

export type NatTableAccessibilityHeaderActionMenuContext = {
  readonly label: string;
};

export type NatTableAccessibilityHeaderActionPinContext = {
  readonly label: string;
  /** Whether the column is pinned at all before toggling. */
  readonly pinState: 'pinned' | 'unpinned';
  readonly toggleAction: 'pin' | 'unpin';
  /** Side targeted by the current button. */
  readonly pinSide: 'left' | 'right';
  /** Currently active pin side for the column, if any. */
  readonly pinnedSide: 'left' | 'right' | null;
};

export type NatTableColumnMoveDirection = 'left' | 'right';

export type NatTableAccessibilityHeaderActionMoveContext = {
  readonly label: string;
  readonly direction: NatTableColumnMoveDirection;
};

/** The `*Text` entries are visible menu item text, the others are `aria-label`s. */
export type NatTableAccessibilityHeaderActionLabels = {
  readonly sortButton?: (context: NatTableAccessibilityHeaderActionSortContext) => string;
  readonly menuButton?: (context: NatTableAccessibilityHeaderActionMenuContext) => string;
  readonly menuLabel?: (context: NatTableAccessibilityHeaderActionMenuContext) => string;
  readonly pinButton?: (context: NatTableAccessibilityHeaderActionPinContext) => string;
  readonly pinButtonText?: (context: NatTableAccessibilityHeaderActionPinContext) => string;
  readonly moveButton?: (context: NatTableAccessibilityHeaderActionMoveContext) => string;
  readonly moveButtonText?: (context: NatTableAccessibilityHeaderActionMoveContext) => string;
};

type NatTableSearchIntl = {
  /** Visible text. */
  readonly label?: string;
  readonly placeholder?: string;
};

export type NatTableColumnVisibilityIntl = {
  /** Visible heading. */
  readonly label?: string;
  readonly groupAriaLabel?: string;
  readonly accessibilityLabels?: NatTableAccessibilityColumnVisibilityLabels;
};

export type NatTablePageSizeIntl = {
  readonly groupAriaLabel?: string;
  readonly accessibilityLabels?: NatTableAccessibilityPageSizeLabels;
};

export type NatTablePagerIntl = {
  readonly groupAriaLabel?: string;
  readonly accessibilityLabels?: NatTableAccessibilityPagerLabels;
};

export type NatTableScrollControlIntl = {
  readonly groupAriaLabel?: string;
  readonly accessibilityLabels?: NatTableAccessibilityScrollControlLabels;
};

export type NatTableHeaderActionsIntl = {
  readonly accessibilityLabels?: NatTableAccessibilityHeaderActionLabels;
};

type NatTableToolbarIntl = {
  /** The `accessibleName` input wins. */
  readonly toolbarLabel?: string;
};

export type NatTableSelectionIntl = {
  readonly columnLabel?: string;
  readonly accessibilityLabels?: NatTableAccessibilitySelectionLabels;
};

export type NatTableControlsIntl = {
  readonly search?: NatTableSearchIntl;
  readonly columnVisibility?: NatTableColumnVisibilityIntl;
  readonly pageSize?: NatTablePageSizeIntl;
  readonly pager?: NatTablePagerIntl;
  readonly scrollControl?: NatTableScrollControlIntl;
  readonly headerActions?: NatTableHeaderActionsIntl;
  readonly toolbar?: NatTableToolbarIntl;
  readonly selection?: NatTableSelectionIntl;
  /** Used for the `...Text` fields passed to the formatters. */
  readonly formatNumber?: NatTableControlsNumberFormatter;
};

export type NatTableControlsIntlConfig = {
  readonly locales?: Record<string, NatTableControlsIntl>;
};

export type NatTableControlsIntlStaticProviderConfig = NatTableControlsIntl | NatTableControlsIntlConfig;

export type NatTableControlsLocalesMap = Record<string, NatTableControlsIntl>;
