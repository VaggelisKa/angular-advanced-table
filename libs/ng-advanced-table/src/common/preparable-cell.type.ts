import type { FlexRenderComponent, RowData } from '@tanstack/angular-table';

import type { CellContext, Table } from './table-features.type';

/**
 * A `cell` function that can also render before there is a row. `ɵprepare` gets none, so it can't show
 * or ask the app anything about one. What the function returns for the row then updates the same
 * component, so both have to set the same inputs.
 */
export type NatTablePreparableCell<TData extends RowData = RowData> = {
  (context: CellContext<TData, unknown>): FlexRenderComponent;
  readonly ɵprepare: (table: Table<TData>) => FlexRenderComponent;
};
