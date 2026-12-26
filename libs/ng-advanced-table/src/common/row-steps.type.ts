import type { Signal } from '@angular/core';
import { InjectionToken } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from './table-features.type';
import type { NatTableBodyState } from './table-status.type';

/** What the table tells about its body. */
export type NatTableRowStepsBody<TData extends RowData = RowData> = {
  readonly bodyState: Signal<NatTableBodyState>;
  /** Every row of the page, also while the body shows a state instead. */
  readonly bodyRows: Signal<readonly Row<TData>[]>;
  /** What `aria-rowcount` says for all rows, with the header. */
  readonly gridRowCount: Signal<number>;
};

/** Draws the rows of a table in steps. */
export type NatTableRowSteps<TData extends RowData = RowData> = {
  /** The rows to draw now, from the first. */
  readonly drawnRows: Signal<readonly Row<TData>[]>;
  /** Tells assistive technology how many rows there are while some are missing. */
  readonly rowCount: Signal<number | null>;
  /** Height to leave free for the rows that are not drawn yet. */
  readonly undrawnHeight: Signal<number>;
  /** Changes when rows leave to be drawn again in a later step. */
  readonly redraws: Signal<number>;
  connect(body: NatTableRowStepsBody<TData>): void;
};

/**
 * Lets `natTableFirstRows` from `ng-advanced-table/virtualization` decide how
 * many rows `NatTable` draws. A table without it draws every row at once.
 */
export const NAT_TABLE_ROW_STEPS = new InjectionToken<NatTableRowSteps>('NAT_TABLE_ROW_STEPS');
