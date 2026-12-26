import type {
  NatTableAccessibilityHeaderActionLabels,
  NatTableAccessibilityHeaderActionMoveContext,
  NatTableAccessibilityHeaderActionPinContext,
  NatTableColumnMoveDirection
} from 'ng-advanced-table/locale';

import type { NatTablePinSide } from '../common/header-menu.type';

// Only the lazy column menu may import this file, or its code moves back into
// the bundle of every table.

const buildPinContext = (
  label: string,
  side: NatTablePinSide,
  pinnedSide: NatTablePinSide | null
): NatTableAccessibilityHeaderActionPinContext => ({
  label,
  pinState: pinnedSide ? 'pinned' : 'unpinned',
  toggleAction: pinnedSide === side ? 'unpin' : 'pin',
  pinSide: side,
  pinnedSide
});

const buildMoveContext = (label: string, direction: NatTableColumnMoveDirection): NatTableAccessibilityHeaderActionMoveContext => ({
  label,
  direction
});

export const resolvePinLabel = (
  labels: NatTableAccessibilityHeaderActionLabels,
  label: string,
  side: NatTablePinSide,
  pinnedSide: NatTablePinSide | null
): string => labels.pinButton?.(buildPinContext(label, side, pinnedSide)) ?? '';

export const resolvePinText = (
  labels: NatTableAccessibilityHeaderActionLabels,
  label: string,
  side: NatTablePinSide,
  pinnedSide: NatTablePinSide | null
): string => labels.pinButtonText?.(buildPinContext(label, side, pinnedSide)) ?? '';

export const resolveMoveLabel = (
  labels: NatTableAccessibilityHeaderActionLabels,
  label: string,
  direction: NatTableColumnMoveDirection
): string => labels.moveButton?.(buildMoveContext(label, direction)) ?? '';

export const resolveMoveText = (
  labels: NatTableAccessibilityHeaderActionLabels,
  label: string,
  direction: NatTableColumnMoveDirection
): string => labels.moveButtonText?.(buildMoveContext(label, direction)) ?? '';

export const resolveMenuLabel = (labels: NatTableAccessibilityHeaderActionLabels, label: string): string =>
  labels.menuLabel?.({ label }) ?? '';
