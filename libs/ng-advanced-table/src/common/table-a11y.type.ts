import type { PaginationState, SortingState } from '@tanstack/angular-table';

import type { TableColumnAccessibilityState } from './column-render.type';
import type { NatTableDataStatus } from './table-status.type';

export type FormatAccessibilityNumber = (value: number) => string;

/** A list announces fields and items where a grid announces columns and rows. */
export type NatTableRendererKind = 'table' | 'list';

export type TableAccessibilitySnapshot = {
  readonly dataStatus: NatTableDataStatus;
  readonly sorting: SortingState;
  readonly sortingKey: string;
  readonly globalFilter: string;
  readonly columnFiltersKey: string;
  /** A copy, because an app may change its selection in place. */
  readonly selectedRowIds: readonly string[];
  readonly pagination: PaginationState;
  readonly pageCount: number;
  readonly visibleRows: number;
  readonly totalRows: number;
  readonly columns: TableColumnAccessibilityState[];
};
