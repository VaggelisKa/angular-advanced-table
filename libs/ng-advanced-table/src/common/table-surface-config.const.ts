import type { NatTableSurfaceConfig } from './table-surface-config.type';

export const DEFAULT_SURFACE_CONFIG: NatTableSurfaceConfig = {
  state: {},
  initialState: {},
  mode: 'auto',
  manualPageCount: undefined,
  enableAnnouncements: true,
  stickyHeader: true,
  enableMultiSort: false,
  locale: undefined,
  accessibilityText: {},
  keybindings: {},
  columnResizeMode: 'onEnd',
  columnSizingMode: 'fill',
  enableColumnResizing: false,
  enableReordering: false,
  enableSorting: false,
  enablePinning: false,
  direction: undefined
};

/** Keys whose `undefined` is a real value (clears the option) instead of "leave unchanged". */
export const UNDEFINED_AS_VALUE_KEYS: ReadonlySet<keyof NatTableSurfaceConfig> = new Set(['manualPageCount', 'locale', 'direction']);

/** Keys compared structurally, so a re-created but equal object keeps downstream computeds stable. */
export const STRUCTURAL_KEYS: ReadonlySet<keyof NatTableSurfaceConfig> = new Set(['accessibilityText', 'keybindings']);
