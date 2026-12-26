import type { Injector } from '@angular/core';
import { runInInjectionContext, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellContext, hasDefaultCell, isCallbackField, isPlainField, isPlainValue, needsComponentRow } from './static-cell.util';

export type RowKindSource<TData extends RowData> = { readonly columns: readonly Column<TData>[]; readonly shown: boolean };

export type RowKind<TData extends RowData> = {
  /** Whether rows need a component boundary around their cells. */
  readonly components: boolean;
  /** Columns to draw as text, which only rows without such a boundary can do. */
  readonly texts: ReadonlySet<Column<TData>>;
  /** Whether the callbacks checked so far seem to return text. */
  readonly checked: ReadonlyMap<Column<TData>, boolean>;
  /** Whether the rows on screen were created with a component boundary, or `null` without rows. */
  readonly started: boolean | null;
};

/** How many rows to look at before a table decides how to draw the cells of a callback. */
const SAMPLE_SIZE = 5;

/**
 * Whether a callback seems to return text. This only picks the faster kind of
 * row to start with: each row still checks what its own callbacks return.
 */
const isTextCallback = <TData extends RowData>(column: Column<TData>, rows: readonly Row<TData>[], injector: Injector): boolean => {
  const { cell } = column.columnDef;

  if (typeof cell !== 'function' || !isCallbackField(column)) return false;

  // TanStack's own callback turns the value of an accessor function into text.
  if (hasDefaultCell(column)) return !column.columnDef.meta?.staticValueComponent;

  try {
    return rows.slice(0, SAMPLE_SIZE).every((row) => {
      const content: unknown = untracked(() => runInInjectionContext(injector, () => cell(cellContext(row, column)) as unknown));

      return content === null || content === undefined || isPlainValue(content);
    });
  } catch {
    return false;
  }
};

/**
 * Text needs no component boundary. A body keeps the kind of rows it started
 * with, and component rows draw text callbacks as well, so do not check them.
 */
export const resolveRowKind = <TData extends RowData>(
  columns: readonly Column<TData>[],
  rows: readonly Row<TData>[],
  previous: RowKind<TData> | undefined,
  injector: Injector
): RowKind<TData> => {
  const needsBoundary = columns.filter((column) => needsComponentRow(column));
  const started = previous?.started ?? null;

  if (!rows.length || started) {
    return { components: needsBoundary.length > 0, texts: new Set(), checked: new Map(), started: rows.length ? started : null };
  }

  const checked = new Map(
    columns
      .filter((column) => !isPlainField(column))
      .map((column) => [column, previous?.checked.get(column) ?? isTextCallback(column, rows, injector)])
  );
  const components = needsBoundary.some((column) => !checked.get(column));

  return {
    components,
    texts: new Set(components ? [] : [...checked.keys()].filter((column) => checked.get(column))),
    checked,
    started: started ?? components
  };
};
