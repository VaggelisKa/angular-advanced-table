import type { RowData } from '@tanstack/angular-table';

import type { Row } from './table-features.type';

/**
 * Needed when the built-in string/number `row.id` default is not enough. Matches the shape of
 * TanStack Table's `getRowId`.
 */
export type NatTableRowIdGetter<TData extends RowData = RowData> = (row: TData, index: number, parent?: Row<TData>) => string;

/**
 * Only fires for activations that did not originate from an interactive descendant (button, link,
 * form control, menu item, `contenteditable`), so that cell-level controls keep their own behavior.
 */
export type NatTableRowActivateEvent<TData extends RowData = RowData> = {
  readonly rowData: TData;
  readonly row: Row<TData>;
  readonly originalEvent: MouseEvent | KeyboardEvent;
};
