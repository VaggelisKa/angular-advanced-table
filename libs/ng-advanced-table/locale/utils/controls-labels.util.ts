import type {
  NatTableAccessibilityColumnVisibilityLabels,
  NatTableAccessibilityHeaderActionLabels,
  NatTableAccessibilityPageSizeLabels,
  NatTableAccessibilityPagerLabels,
  NatTableAccessibilityScrollControlLabels,
  NatTableAccessibilitySelectionLabels
} from '../common/controls.type';

const mergeColumnVisibilityText = (
  parent?: NatTableAccessibilityColumnVisibilityLabels,
  override?: NatTableAccessibilityColumnVisibilityLabels
): Partial<NatTableAccessibilityColumnVisibilityLabels> => ({
  heading: override?.heading ?? parent?.heading,
  groupAriaLabel: override?.groupAriaLabel ?? parent?.groupAriaLabel
});

const mergeColumnVisibilityFormatters = (
  parent?: NatTableAccessibilityColumnVisibilityLabels,
  override?: NatTableAccessibilityColumnVisibilityLabels
): Partial<NatTableAccessibilityColumnVisibilityLabels> => ({
  visibilitySummary: override?.visibilitySummary ?? parent?.visibilitySummary,
  toggleColumnAriaLabel: override?.toggleColumnAriaLabel ?? parent?.toggleColumnAriaLabel,
  columnState: override?.columnState ?? parent?.columnState
});

export const mergeColumnVisibilityLabels = (
  parent?: NatTableAccessibilityColumnVisibilityLabels,
  override?: NatTableAccessibilityColumnVisibilityLabels
): NatTableAccessibilityColumnVisibilityLabels => ({
  ...mergeColumnVisibilityText(parent, override),
  ...mergeColumnVisibilityFormatters(parent, override)
});

export const mergePageSizeLabels = (
  parent?: NatTableAccessibilityPageSizeLabels,
  override?: NatTableAccessibilityPageSizeLabels
): NatTableAccessibilityPageSizeLabels => ({
  groupAriaLabel: override?.groupAriaLabel ?? parent?.groupAriaLabel,
  pageSizeOptionText: override?.pageSizeOptionText ?? parent?.pageSizeOptionText,
  pageSizeOptionAriaLabel: override?.pageSizeOptionAriaLabel ?? parent?.pageSizeOptionAriaLabel
});

const mergePagerButtonLabels = (
  parent?: NatTableAccessibilityPagerLabels,
  override?: NatTableAccessibilityPagerLabels
): Partial<NatTableAccessibilityPagerLabels> => ({
  groupAriaLabel: override?.groupAriaLabel ?? parent?.groupAriaLabel,
  previousPageAriaLabel: override?.previousPageAriaLabel ?? parent?.previousPageAriaLabel
});

const mergePagerIndicatorLabels = (
  parent?: NatTableAccessibilityPagerLabels,
  override?: NatTableAccessibilityPagerLabels
): Partial<NatTableAccessibilityPagerLabels> => ({
  nextPageAriaLabel: override?.nextPageAriaLabel ?? parent?.nextPageAriaLabel,
  pageIndicator: override?.pageIndicator ?? parent?.pageIndicator
});

export const mergePagerLabels = (
  parent?: NatTableAccessibilityPagerLabels,
  override?: NatTableAccessibilityPagerLabels
): NatTableAccessibilityPagerLabels => ({
  ...mergePagerButtonLabels(parent, override),
  ...mergePagerIndicatorLabels(parent, override)
});

const mergeScrollControlButtonLabels = (
  parent?: NatTableAccessibilityScrollControlLabels,
  override?: NatTableAccessibilityScrollControlLabels
): Partial<NatTableAccessibilityScrollControlLabels> => ({
  groupAriaLabel: override?.groupAriaLabel ?? parent?.groupAriaLabel,
  scrollLeftAriaLabel: override?.scrollLeftAriaLabel ?? parent?.scrollLeftAriaLabel,
  scrollRightAriaLabel: override?.scrollRightAriaLabel ?? parent?.scrollRightAriaLabel
});

const mergeScrollControlPositionLabels = (
  parent?: NatTableAccessibilityScrollControlLabels,
  override?: NatTableAccessibilityScrollControlLabels
): Partial<NatTableAccessibilityScrollControlLabels> => ({
  scrollPositionAriaLabel: override?.scrollPositionAriaLabel ?? parent?.scrollPositionAriaLabel,
  scrollPositionText: override?.scrollPositionText ?? parent?.scrollPositionText
});

export const mergeScrollControlLabels = (
  parent?: NatTableAccessibilityScrollControlLabels,
  override?: NatTableAccessibilityScrollControlLabels
): NatTableAccessibilityScrollControlLabels => ({
  ...mergeScrollControlButtonLabels(parent, override),
  ...mergeScrollControlPositionLabels(parent, override)
});

export const mergeSelectionLabels = (
  parent?: NatTableAccessibilitySelectionLabels,
  override?: NatTableAccessibilitySelectionLabels
): NatTableAccessibilitySelectionLabels => ({
  selectAllAriaLabel: override?.selectAllAriaLabel ?? parent?.selectAllAriaLabel,
  selectRowAriaLabel: override?.selectRowAriaLabel ?? parent?.selectRowAriaLabel
});

const mergeHeaderSortAndMenuLabels = (
  parent?: NatTableAccessibilityHeaderActionLabels,
  override?: NatTableAccessibilityHeaderActionLabels
): Partial<NatTableAccessibilityHeaderActionLabels> => ({
  sortButton: override?.sortButton ?? parent?.sortButton,
  menuButton: override?.menuButton ?? parent?.menuButton,
  menuLabel: override?.menuLabel ?? parent?.menuLabel
});

const mergeHeaderPinLabels = (
  parent?: NatTableAccessibilityHeaderActionLabels,
  override?: NatTableAccessibilityHeaderActionLabels
): Partial<NatTableAccessibilityHeaderActionLabels> => ({
  pinButton: override?.pinButton ?? parent?.pinButton,
  pinButtonText: override?.pinButtonText ?? parent?.pinButtonText
});

const mergeHeaderMoveLabels = (
  parent?: NatTableAccessibilityHeaderActionLabels,
  override?: NatTableAccessibilityHeaderActionLabels
): Partial<NatTableAccessibilityHeaderActionLabels> => ({
  moveButton: override?.moveButton ?? parent?.moveButton,
  moveButtonText: override?.moveButtonText ?? parent?.moveButtonText
});

export const mergeHeaderActionLabels = (
  parent?: NatTableAccessibilityHeaderActionLabels,
  override?: NatTableAccessibilityHeaderActionLabels
): NatTableAccessibilityHeaderActionLabels => ({
  ...mergeHeaderSortAndMenuLabels(parent, override),
  ...mergeHeaderPinLabels(parent, override),
  ...mergeHeaderMoveLabels(parent, override)
});
