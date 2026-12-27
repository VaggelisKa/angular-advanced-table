import type { Injector, Signal } from '@angular/core';
import { computed, runInInjectionContext, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';
import { FlexRenderComponentInstance } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { takeResult } from './static-callback-result';
import type { StaticCellContext } from './static-cell-injector';
import { cellContext } from './static-cell.util';

/** Nothing new to show, so a cell keeps its content. */
export const unavailable = Symbol('unavailable');

const visibility = new WeakMap<Column<RowData>, Signal<boolean>>();

export const isShown = (column: Column<RowData>): boolean => {
  let shown = visibility.get(column);

  if (!shown) {
    shown = computed(() => column.table.getColumn(column.id) === column && column.getIsVisible());
    visibility.set(column, shown);
  }

  return untracked(shown);
};

// A callback can change the inputs or listeners of a cached component definition.
export const sameContent = (previous: unknown, next: unknown): boolean =>
  Object.is(previous, next) && !(next instanceof FlexRenderComponentInstance);

/** Calls the `cell` of a column for one row, and again only when a signal that it read has changed. */
export class StaticContentSource {
  public readonly context: StaticCellContext;
  public calls = 0;

  /** Throws while the callback fails. */
  public readonly read = computed(
    () => {
      this.calls++;

      return this.call();
    },
    { equal: sameContent }
  );

  public constructor(
    public readonly row: Row,
    public readonly column: Column<RowData>,
    private readonly injector: Injector
  ) {
    this.context = cellContext(row as unknown as Row<RowData>, column);
  }

  private call(): unknown {
    const { cell } = this.column.columnDef;

    if (typeof cell !== 'function') return cell;

    // An effect may run before the cells of a replaced or hidden column are gone: do not call their
    // callbacks again.
    if (!isShown(this.column)) return unavailable;

    const known = takeResult(this.row, this.column);

    if (!known) return runInInjectionContext(this.injector, () => cell(this.context) as unknown);

    if (known.failure) throw known.failure.error;

    return known.content;
  }
}

export class StaticTextSources {
  private readonly sources = new Map<Column<RowData>, StaticContentSource>();

  public constructor(private readonly injector: Injector) {}

  public find(row: Row, column: Column<RowData>): StaticContentSource | undefined {
    const source = this.sources.get(column);

    return source?.row === row ? source : undefined;
  }

  public get(row: Row, column: Column<RowData>): StaticContentSource {
    let source = this.find(row, column);

    if (!source) {
      source = new StaticContentSource(row, column, this.injector);
      this.sources.set(column, source);
    }

    return source;
  }

  public keep(columns: ReadonlySet<Column<RowData>> | null): void {
    for (const column of this.sources.keys()) {
      if (!columns?.has(column)) this.sources.delete(column);
    }
  }
}
