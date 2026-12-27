import type { RowData } from '@tanstack/angular-table';

import type { Row } from 'ng-advanced-table';

export type NatTableSelectionColumnOptions<TData extends RowData = RowData> = {
  /** Defaults to `__natSelect`. */
  readonly columnId?: string;
  /** Defaults to the locale `selection.columnLabel`. */
  readonly label?: string;
  /** Pixels. Defaults to 48. */
  readonly size?: number;
  /** Defaults to true. */
  readonly enablePinning?: boolean;
  /**
   * Whether clicks and Enter/Space that start beside the checkbox may emit `rowActivate`. Defaults
   * to `false`: the checkbox is well under the 24 px WCAG 2.5.8 target, so the padding around it
   * must not be a second, larger row target.
   */
  readonly rowActivation?: boolean;
  /** Defaults to the locale label. */
  readonly selectAllAriaLabel?: string;
  /** Defaults to the locale formatter. */
  readonly selectRowAriaLabel?: (row: Row<TData>) => string;
};
