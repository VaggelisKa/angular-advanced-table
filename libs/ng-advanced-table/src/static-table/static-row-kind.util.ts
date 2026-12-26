import type { Injector } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { callAhead } from './static-callback-result';
import { hasDefaultCell, isCallbackField, isPlainField, isPlainValue, needsComponentRow } from './static-cell.util';

export type RowKindSource<TData extends RowData> = {
  readonly columns: readonly Column<TData>[];
  /** Visible columns that show their callback. The others must not call it. */
  readonly called: readonly Column<TData>[];
  readonly shown: boolean;
};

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
 * Whether a callback seems to return text, or `undefined` for a column that
 * is hidden or shows a projected template, whose callback must not run yet. This only picks the faster kind of row to
 * start with: each row still checks what its own callbacks return, and shows
 * the results from here.
 */
const isTextCallback = <TData extends RowData>(
  column: Column<TData>,
  called: readonly Column<TData>[],
  rows: readonly Row<TData>[],
  injector: Injector
): boolean | undefined => {
  if (!isCallbackField(column)) return false;

  // TanStack's own callback turns the value of an accessor function into text.
  if (hasDefaultCell(column)) return !column.columnDef.meta?.staticValueComponent;

  if (!called.includes(column)) return undefined;

  return rows.slice(0, SAMPLE_SIZE).every((row) => {
    const { content } = callAhead(row, column, injector);

    return content === null || content === undefined || isPlainValue(content);
  });
};

/**
 * Text needs no component boundary. A body keeps the kind of rows it started
 * with, and component rows draw text callbacks as well, so do not check them.
 */
export const resolveRowKind = <TData extends RowData>(
  { columns, called }: RowKindSource<TData>,
  rows: readonly Row<TData>[],
  previous: RowKind<TData> | undefined,
  injector: Injector
): RowKind<TData> => {
  const needsBoundary = columns.filter((column) => needsComponentRow(column));
  const started = previous?.started ?? null;

  if (!rows.length || started) {
    return { components: needsBoundary.length > 0, texts: new Set(), checked: new Map(), started: rows.length ? started : null };
  }

  const checked = new Map<Column<TData>, boolean>();
  const unknown = new Set<Column<TData>>();

  for (const column of columns) {
    if (isPlainField(column)) continue;

    const isText = previous?.checked.get(column) ?? isTextCallback(column, called, rows, injector);

    if (isText === undefined) unknown.add(column);
    else checked.set(column, isText);
  }

  const components = needsBoundary.some((column) => !checked.get(column) && !unknown.has(column));

  return {
    components,
    texts: new Set(components ? [] : [...checked.keys()].filter((column) => checked.get(column))),
    checked,
    started: started ?? components
  };
};
