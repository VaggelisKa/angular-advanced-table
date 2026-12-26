import type { Signal } from '@angular/core';
import { InjectionToken } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from './table-features.type';

/** What the table tells about its body. */
export type NatTableRowStepsBody<TData extends RowData = RowData> = {
  /** Every row to show, or none while the body shows a state. */
  readonly rows: Signal<readonly Row<TData>[]>;
  /** What `aria-rowcount` says for all rows, with the header. */
  readonly rowCount: Signal<number>;
  /** The scrollable region around the table. */
  readonly region: () => HTMLElement | undefined;
  /** Whether other content between the rows can lose more than text when it is removed. */
  readonly holdsState: () => boolean;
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
  /**
   * Call it when a row shows more than text. Removing such a row can lose focus,
   * a draft or the state of a component, so rows then stay once they are drawn.
   */
  keepRows(): void;
};

/**
 * Lets `natTableFirstRows` from `ng-advanced-table/virtualization` decide how
 * many rows `NatTable` draws. A table without it draws every row at once.
 */
export const NAT_TABLE_ROW_STEPS = new InjectionToken<NatTableRowSteps>('NAT_TABLE_ROW_STEPS');
