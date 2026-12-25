import type { RowData } from '@tanstack/angular-table';

import type { HeaderContext } from 'ng-advanced-table';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

/** Side a pin action targets. */
export type NatTablePinSide = 'left' | 'right';

/** Menu item that takes focus when the menu opens. */
export type NatTableHeaderMenuFocus = 'first' | 'last';

/** What the column menu needs from the header that opens it. */
export type NatTableHeaderMenuOptions = {
  readonly context: HeaderContext<RowData, unknown>;
  /** Column label used in the menu's accessible names. */
  readonly label: string;
  readonly accessibilityLabels: NatTableAccessibilityHeaderActionLabels;
  readonly enableColumnPinActions: boolean;
  readonly enableColumnReorderActions: boolean;
};
