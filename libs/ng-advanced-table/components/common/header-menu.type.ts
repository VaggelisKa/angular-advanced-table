import type { RowData } from '@tanstack/angular-table';

import type { HeaderContext } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

export type NatTablePinSide = 'left' | 'right';

export type NatTableHeaderMenuFocus = 'first' | 'last';

export type NatTableHeaderMenuOptions = {
  readonly context: HeaderContext<RowData, unknown>;
  readonly label: string;
  readonly accessibilityLabels: NatTableAccessibilityHeaderActionLabels;
  readonly enableColumnPinActions: boolean;
  readonly enableColumnReorderActions: boolean;
};
