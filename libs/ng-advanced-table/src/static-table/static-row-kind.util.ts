import type { Signal } from '@angular/core';
import { Injector, inject, linkedSignal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import type { NatTableState } from '../domain-logic/table.state';
import { callAhead } from './static-callback-result';
import { hasDefaultCell, isCallbackField, isPlainField, isPlainValue, needsComponentRow } from './static-cell.util';

export type RowKindSource<TData extends RowData> = {
  readonly columns: readonly Column<TData>[];
  /** Visible columns that show their callback. The others must not call it. */
  readonly called: readonly Column<TData>[];
  readonly shown: boolean;
};

export type RowKind<TData extends RowData> = {
  readonly components: boolean;
  readonly texts: ReadonlySet<Column<TData>>;
  readonly checked: ReadonlyMap<Column<TData>, boolean>;
  /** `null` without rows. */
  readonly started: boolean | null;
};

/** Rows to look at before the table decides how to draw the cells of a callback. */
const SAMPLE_SIZE = 5;

/**
 * `undefined` for a column that is hidden or shows a projected template, whose callback must not
 * run yet.
 * This only picks the faster kind of row to start with: each row still checks what its own
 * callbacks return.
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

/** A body keeps the kind of rows it started with. */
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

/** Hiding the last component column must not replace the row or a focused sibling, so `columns` has hidden ones too. */
export const injectRowKind = <TData extends RowData>(
  state: NatTableState<TData>,
  templates: Signal<ReadonlyMap<string, unknown>>,
  isShown: () => boolean,
  rows: () => readonly Row<TData>[]
): Signal<RowKind<TData>> => {
  const injector = inject(Injector);

  return linkedSignal<RowKindSource<TData>, RowKind<TData>>({
    source: () => ({
      columns: state.allLeafColumns(),
      called: state.visibleColumns().filter(({ id }) => !templates().has(id)),
      shown: isShown()
    }),
    computation: (current, previous) => resolveRowKind(current, current.shown ? untracked(rows) : [], previous?.value, injector)
  });
};
