import type { Injector } from '@angular/core';
import { computed, runInInjectionContext, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellContext } from './static-cell.util';

type CallbackResult = {
  readonly content?: unknown;
  readonly failure?: { readonly error: unknown };
  /** Whether a signal that the callback read has changed. Follow it to learn about the change. */
  readonly stale: () => boolean;
};

/** Results that no cell shows yet. A published record always comes with a new row. */
const results = new WeakMap<object, Map<unknown, CallbackResult>>();

/** Runs a function right away. Returns whether a signal that it read has changed, without running it again. */
export const runOnce = (run: () => void): (() => boolean) => {
  let ran = false;
  const stale = computed(() => {
    if (ran) return true;

    ran = true;
    run();

    return false;
  });

  untracked(stale);

  return stale;
};

/** Keeps a result for the cell that shows it next, so that it does not call the callback again. */
export const keepResult = (row: object, column: object, result: CallbackResult): void => {
  const known = results.get(row) ?? new Map<unknown, CallbackResult>();

  results.set(row, known.set(column, result));
};

/** Takes a result that is still current, and follows its signals in the caller's reactive context. */
export const takeResult = (row: object, column: object): CallbackResult | undefined => {
  const known = results.get(row);
  const result = known?.get(column);

  known?.delete(column);

  return result?.stale() ? undefined : result;
};

/** Calls the `cell` callback of a column before its cell exists. */
export const callAhead = <TData extends RowData>(row: Row<TData>, column: Column<TData>, injector: Injector): CallbackResult => {
  const { cell } = column.columnDef;
  let content: unknown;
  let failure: { readonly error: unknown } | undefined;

  const stale = runOnce(() => {
    try {
      content = typeof cell === 'function' ? runInInjectionContext(injector, () => cell(cellContext(row, column)) as unknown) : cell;
    } catch (error) {
      failure = { error };
    }
  });
  const result = { content, failure, stale };

  keepResult(row, column, result);

  return result;
};
