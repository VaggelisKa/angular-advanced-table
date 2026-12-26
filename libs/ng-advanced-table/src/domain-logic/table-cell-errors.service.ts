import { isPlatformServer } from '@angular/common';
import { Injectable, Injector, PLATFORM_ID, afterNextRender, effect, inject, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTone } from '../common/column-meta.type';
import type { CellContext, Column, Row } from '../common/table-features.type';
import { getCellTone } from '../utils/interaction.util';

/**
 * Errors from the accessors and callbacks that fill body cells. Angular ends
 * the whole update at the first error it sees, which would leave every later
 * row with its old content. Cells hand their errors over here instead and stay
 * blank. The first one is thrown once the page is up to date, so it still
 * reaches `ErrorHandler`, an `@boundary` around the table, and tests.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance state, provided by NatGrid and NatTable, not root.
@Injectable()
export class NatTableCellErrors {
  public readonly injector = inject(Injector);

  /** The message last reported for each cell. A cell that keeps failing runs again in every pass. */
  private readonly reported = new WeakMap<object, Map<string, string>>();
  private readonly raised = signal<{ readonly error: unknown } | null>(null);
  /** The first error of an update, until it is thrown. */
  private waiting: { readonly error: unknown } | null = null;

  public constructor() {
    effect(() => {
      const raised = this.raised();

      if (!raised) return;

      this.waiting = null;

      throw raised.error;
    });
  }

  public report<TData extends RowData>(row: Row<TData>, columnId: string, error: unknown): void {
    const messages = this.reported.get(row) ?? new Map<string, string>();
    const message = String(error);

    if (messages.get(columnId) === message) return;

    this.reported.set(row, messages.set(columnId, message));

    if (this.waiting) return;

    this.waiting = { error };
    untracked(() => {
      // The server has no render hooks, and nothing on it is updated twice.
      if (isPlatformServer(this.injector.get(PLATFORM_ID))) this.raise();
      else afterNextRender({ read: () => this.raise() }, { injector: this.injector });
    });
  }

  /** A cell whose `cellTone` callback throws has no tone. */
  public readonly getCellTone = <TData extends RowData>(
    column: Column<TData, unknown>,
    context: CellContext<TData, unknown>
  ): NatTableCellTone | null => {
    try {
      return getCellTone(column, context);
    } catch (error) {
      this.report(context.row, column.id, error);

      return null;
    }
  };

  private raise(): void {
    this.raised.set(this.waiting);
  }
}

/** Anything inside a table's template. The service is only looked up once a cell fails. */
export type NatTableCellErrorHost = { readonly injector: Injector };

export const reportCellError = <TData extends RowData>(
  { injector }: NatTableCellErrorHost,
  row: Row<TData>,
  columnId: string,
  error: unknown
): void => injector.get(NatTableCellErrors).report(row, columnId, error);
