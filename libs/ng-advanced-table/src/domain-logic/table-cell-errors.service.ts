import { isPlatformServer } from '@angular/common';
import {
  ErrorHandler,
  Injectable,
  Injector,
  NgZone,
  PLATFORM_ID,
  afterNextRender,
  effect,
  inject,
  signal,
  untracked
} from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTone } from '../common/column-meta.type';
import type { CellContext, Column, Row } from '../common/table-features.type';
import { getCellTone } from '../utils/interaction.util';

type Reported = WeakMap<object, Map<string, string>>;
/** The first failure of each column in one update. */
type Failures = Map<string, { readonly error: unknown; readonly message: string }>;

/** The message last reported for each cell. A cell that keeps failing runs again in every pass. */
const contents: Reported = new WeakMap();
/** Apart from the contents, because content that works says nothing about its tone. */
const tones: Reported = new WeakMap();

/** Lets a cell report the same message again when it fails later. */
export const cellRecovered = (row: object, columnId: string): void => {
  contents.get(row)?.delete(columnId);
};

/**
 * Angular ends the whole update at the first error it sees, which would leave every later row with
 * its old content. Cells hand their errors over here instead and stay blank. The first one is
 * thrown once the page is up to date, so that it still reaches `ErrorHandler`, an `@boundary`
 * around the table, and tests. Only one can be thrown, so other columns go to `ErrorHandler` directly.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table-instance state, provided by NatGrid and NatTable, not root.
@Injectable()
export class NatTableCellErrors {
  public readonly injector = inject(Injector);

  private readonly raised = signal<Failures | null>(null);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly zone = inject(NgZone);
  private waiting: Failures | null = null;

  public constructor() {
    effect(() => {
      const raised = this.raised();

      if (!raised) return;

      const [first, ...others] = raised.values();

      this.waiting = null;
      queueMicrotask(() => {
        // The error makes Angular forget which views below still wait for an update. This has it look again.
        this.raised.set(null);

        // Angular calls the handler outside its zone too.
        this.zone.runOutsideAngular(() => {
          for (const { error } of others) {
            try {
              this.errorHandler.handleError(error);
            } catch (thrown) {
              // Uncaught, it would drop the errors after it and could end a server process.
              console.error(thrown);
            }
          }
        });
      });

      throw first.error;
    });
  }

  public report<TData extends RowData>(row: Row<TData>, columnId: string, error: unknown, reported = contents): void {
    const messages = reported.get(row) ?? new Map<string, string>();
    const message = String(error);

    if (messages.get(columnId) === message) return;

    const { waiting } = this;
    const first = waiting?.get(columnId);

    // Rows that each fail in their own way would flood `ErrorHandler`. The others get a later update.
    if (first && first.message !== message) return;

    reported.set(row, messages.set(columnId, message));

    if (first) return;

    const failure = { error, message };

    if (waiting) {
      waiting.set(columnId, failure);

      return;
    }

    this.waiting = new Map([[columnId, failure]]);
    untracked(() => {
      // The server has no render hooks, and nothing on it is updated twice.
      if (isPlatformServer(this.injector.get(PLATFORM_ID))) this.raise();
      else afterNextRender({ read: () => this.raise() }, { injector: this.injector });
    });
  }

  public readonly getCellTone = <TData extends RowData>(
    column: Column<TData, unknown>,
    context: CellContext<TData, unknown>
  ): NatTableCellTone | null => {
    try {
      const tone = getCellTone(column, context);

      tones.get(context.row)?.delete(column.id);

      return tone;
    } catch (error) {
      this.report(context.row, column.id, error, tones);

      return null;
    }
  };

  private raise(): void {
    this.raised.set(this.waiting);
  }
}

/** The service is only looked up once a cell fails. */
export type NatTableCellErrorHost = { readonly injector: Injector };

export const reportCellError = <TData extends RowData>(
  { injector }: NatTableCellErrorHost,
  row: Row<TData>,
  columnId: string,
  error: unknown
): void => injector.get(NatTableCellErrors).report(row, columnId, error);
