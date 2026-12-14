import type { Signal } from '@angular/core';

import type { NatTableAccessibilityText } from 'ng-advanced-table/locale';

import type { NatTableMode, NatTableModeConfiguration, NatTableUserState } from './table-state.type';
import type { NatTableKeybindings } from '../hotkey-a11y/common/keybindings.type';

export type NatTableColumnResizeMode = 'onEnd' | 'onChange';

export type NatTableColumnSizingMode = 'fill' | 'fixed';

export type NatTableDirection = 'ltr' | 'rtl';

/**
 * Everything the initiator (`NatTableSurface`, or a host that provides the
 * service itself) hands the state manager. `state` holds the controlled slices
 * of the `[(query)]` and `[(state)]` bindings; every other key is surface-wide configuration.
 */
export type NatTableSurfaceConfig = {
  readonly state: Partial<NatTableUserState>;
  readonly initialState: Partial<NatTableUserState>;
  readonly mode: NatTableMode | NatTableModeConfiguration;
  readonly manualPageCount: number | undefined;
  readonly enableAnnouncements: boolean;
  readonly stickyHeader: boolean;
  readonly enableMultiSort: boolean;
  readonly locale: string | undefined;
  readonly accessibilityText: NatTableAccessibilityText;
  readonly keybindings: NatTableKeybindings;
  readonly columnResizeMode: NatTableColumnResizeMode;
  readonly columnSizingMode: NatTableColumnSizingMode;
  readonly enableColumnResizing: boolean;
  readonly enableReordering: boolean;
  readonly enableSorting: boolean;
  readonly enablePinning: boolean;
  readonly direction: NatTableDirection | undefined;
};

/** Initiator signals the service reads live, one per configuration key (see `connect`). */
export type NatTableSurfaceSources = { readonly [K in keyof NatTableSurfaceConfig]?: Signal<NatTableSurfaceConfig[K]> };
