import type { ElementRef, Signal, WritableSignal } from '@angular/core';
import { InjectionToken } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from './table-features.type';
import type { NatTableUserState } from './table-state.type';
import type { NatTableBodyState } from './table-status.type';

/**
 * The slice of table state a body-row rendering strategy needs, so that
 * `ng-advanced-table/virtualization` can drive the table without core exporting `NatTableState`,
 * its internal per-table hub.
 */
export type NatTableRowWindowHost<TData extends RowData = RowData> = {
  /** Rows in the final sorted/filtered/paginated model. */
  readonly bodyRows: Signal<readonly Row<TData>[]>;
  readonly bodyState: Signal<NatTableBodyState>;
  /**
   * Tracked to re-measure on any replacement. Row identity, not this reference, decides whether the
   * mounted window resets.
   */
  readonly data: Signal<readonly TData[]>;
  readonly headerRowCount: Signal<number>;
  /** Lets a strategy tell a real grid focus target from an unrelated descendant. */
  isDelegatedCellControl(cell: HTMLElement, target: HTMLElement): boolean;
  readonly mergedState: Signal<NatTableUserState>;
  readonly resolvedCaption: Signal<string>;
  readonly stickyHeader: Signal<boolean>;
  /**
   * Running count of sub-header rows at or before each page row, by page index. Empty when no
   * sub-header renders. A windowed body cannot count them from the DOM, because most of them are
   * unmounted.
   */
  readonly subHeaderRowOffsets: Signal<readonly number[]>;
  /**
   * Rendered sub-headers by the id of the row that opens their group. The `id` of a sub-header
   * stays the same when a sort or new data gives its group another first row, so that a strategy
   * can follow a focused one.
   */
  readonly subHeaderItems: Signal<ReadonlyMap<string, { readonly id: symbol }>>;
  readonly tableRegionRef: Signal<ElementRef<HTMLElement> | undefined>;
  readonly visibleColumns: Signal<readonly Column<TData, unknown>[]>;
};

export const NAT_TABLE_ROW_WINDOW_HOST = new InjectionToken<NatTableRowWindowHost>('NAT_TABLE_ROW_WINDOW_HOST');

export type NatTableColumnField = { readonly id: string; readonly index: number; readonly column: unknown };

/** The injected `NatTableRowWindowHost` is this as well. Not part of the public type. */
export type NatTableColumnWindowHost = {
  readonly resolvedDirection: Signal<'ltr' | 'rtl'>;
  readonly resolvedColumnWidths: Signal<Readonly<Record<string, number>>>;
  /** Body rows draw what this returns for their columns. A field with a `span` is a gap. */
  readonly columnWindow: WritableSignal<<TField extends NatTableColumnField>(fields: TField[]) => TField[]>;
};
