import type { RowData } from '@tanstack/angular-table';

import type { NatTableRow } from './cell-template.type';
import type { Table } from './table-features.type';

export type NatListItemTemplateContext<TData extends RowData = RowData> = {
  /** Alias for `row.original`. */
  readonly $implicit: TData;
  readonly row: NatTableRow<TData>;
  /** Zero-based position of the item among the items of the current page. */
  readonly rowIndex: number;
  readonly selected: boolean;
  /** Ids of the visible columns in display order, for templates that honour column visibility or order. */
  readonly visibleColumnIds: readonly string[];
  readonly table: Table<TData>;
};
