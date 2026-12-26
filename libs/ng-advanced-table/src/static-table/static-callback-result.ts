import type { Injector } from '@angular/core';
import { computed, runInInjectionContext, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import type { RowPlan } from './static-cell.type';
import { cellContext, failedValue } from './static-cell.util';

type CallbackResult = {
  readonly content?: unknown;
  readonly failure?: { readonly error: unknown };
  /** Follow it to learn about the change. */
  readonly stale: Check;
};

/** Whether a signal that an earlier call read has changed. */
export type Check = () => boolean;

/** Texts from earlier calls, each with the check of its call. */
export type KnownTexts = ReadonlyMap<Column<RowData>, { readonly text: unknown; readonly changed: Check }>;

/** Results that no cell shows yet. A published record always comes with a new row. */
const results = new WeakMap<object, Map<unknown, CallbackResult>>();

/** Runs a function right away. Returns whether a signal that it read has changed, without running it again. */
export const runOnce = (run: () => void): Check => {
  // A row keeps the check for as long as it is mounted, but not what the function holds.
  let pending: (() => void) | undefined = run;
  const stale = computed(() => {
    const current = pending;

    if (!current) return true;

    pending = undefined;
    current();

    return false;
  });

  untracked(stale);

  return stale;
};

/** One check for several calls. It holds on to nothing else, because a row keeps it. */
export const anyOf = (checks: Iterable<Check>): Check => {
  const list = [...new Set(checks)];

  return () => list.some((changed) => changed());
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

/** A callback can return nothing for some rows. */
export const toText = (content: unknown): unknown => content ?? '';

/** What the text columns of a row show. Without `checks`, one call returned all of it. */
export const readTexts = (
  { values }: RowPlan,
  shown: readonly unknown[],
  changed: Check,
  checks?: ReadonlyMap<Column<RowData>, Check>
): KnownTexts =>
  new Map(
    values.flatMap(({ column, text }, index) =>
      text ? [[column, { text: shown[index], changed: checks?.get(column) ?? changed }] as const] : []
    )
  );

/** Leaves a text for the general cell of the same column. A failure is already reported, and shows as nothing. */
export const keepText = (row: Row, column: Column<RowData>, text: unknown, stale: Check): void =>
  keepResult(row, column, { content: text === failedValue ? null : text, stale });

/** Calls the `cell` of a column for a row, unless an earlier result is still current. */
export const callCell = (row: Row, column: Column<RowData>): unknown => {
  const { cell } = column.columnDef;
  const known = takeResult(row, column);

  if (known?.failure) throw known.failure.error;

  if (known) return known.content;

  return typeof cell === 'function' ? cell(cellContext(row as unknown as Row<RowData>, column)) : cell;
};
