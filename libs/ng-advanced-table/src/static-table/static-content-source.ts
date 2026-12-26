import type { Injector } from '@angular/core';
import { computed, runInInjectionContext, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { takeResult } from './static-callback-result';
import type { StaticCellContext } from './static-cell-injector';
import { cellContext } from './static-cell.util';

/** There is nothing new to show, so a cell keeps its content. */
export const unavailable = Symbol('unavailable');

export const isShown = (column: Column<RowData>): boolean =>
  untracked(() => column.table.getColumn(column.id) === column && column.getIsVisible());

/** Calls the `cell` of a column for one row, and again only when a signal that it read has changed. */
export class StaticContentSource {
  public readonly context: StaticCellContext;
  private readonly content = computed(() => this.call());
  private failure?: { readonly error: unknown };

  public constructor(
    public readonly row: Row,
    public readonly column: Column<RowData>,
    private readonly injector: Injector
  ) {
    this.context = cellContext(row as unknown as Row<RowData>, column);
  }

  /** A neighbor's signal visits this cell too, so throw each error once. */
  public read(): unknown {
    try {
      return this.content();
    } catch (error) {
      if (this.failure && Object.is(this.failure.error, error)) return unavailable;

      this.failure = { error };

      throw error;
    }
  }

  /** Reads without following signals, and leaves an error for `read` to report. */
  public peek(): unknown {
    try {
      return untracked(this.content);
    } catch {
      return unavailable;
    }
  }

  private call(): unknown {
    const { cell } = this.column.columnDef;

    if (typeof cell !== 'function') return cell;

    // A signal can change together with the columns. An effect may then run before the
    // cells of a replaced or hidden column are gone. Do not call their callbacks again.
    if (!isShown(this.column)) return unavailable;

    const known = takeResult(this.row, this.column);

    if (!known) return runInInjectionContext(this.injector, () => cell(this.context) as unknown);

    if (known.failure) throw known.failure.error;

    return known.content;
  }
}

/**
 * The sources of one row, for columns that usually show text. When the row needs
 * its general cells after all, those take over what it already read.
 */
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

  /** Forget the columns that left, with the rows that they hold on to. */
  public keep(columns: ReadonlySet<Column<RowData>> | null): void {
    for (const column of this.sources.keys()) {
      if (!columns?.has(column)) this.sources.delete(column);
    }
  }
}
