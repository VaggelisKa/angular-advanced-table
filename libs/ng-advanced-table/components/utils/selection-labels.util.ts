import {
  NAT_EN_CONTROLS_LOCALE_LABELS,
  NAT_EN_LOCALE_ID,
  matchNatTableLocaleId,
  mergeSelectionLabels
} from 'ng-advanced-table/locale';
import type { NatTableAccessibilitySelectionLabels, NatTableControlsIntlConfig } from 'ng-advanced-table/locale';

/**
 * The selection labels of `resolveNatTableControlsIntl`. Every checkbox needs them in each check, so
 * this leaves out the labels of the other controls.
 */
export const resolveSelectionLabels = (
  { locales }: NatTableControlsIntlConfig,
  localeId: string
): NatTableAccessibilitySelectionLabels => {
  const english = locales?.[NAT_EN_LOCALE_ID] ?? NAT_EN_CONTROLS_LOCALE_LABELS;
  const matchedId = matchNatTableLocaleId(locales, localeId);
  const active = matchedId === null ? undefined : locales?.[matchedId];

  return mergeSelectionLabels(english.selection?.accessibilityLabels, active?.selection?.accessibilityLabels);
};
