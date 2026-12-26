import type { Injector } from '@angular/core';
import { computed, effect, runInInjectionContext, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import type { PlainValue, PlannedValue, RowPlan } from './static-cell.type';
import { cellContext, comparePlainValues, isPlainValue, readField } from './static-cell.util';
import { StaticTextSources, unavailable } from './static-content-source';
import type { StaticTextWatch } from './static-text-watch';

type TextRow = {
  /** What the row shows, or `null` while it needs its general cells. */
  values: PlainValue[] | null;
  readonly contents: { sources?: StaticTextSources };
  /** Shows changed values, or the general cells once there are none. */
  refreshText(): void;
};

/** A callback can return nothing for some rows. */
const toText = (content: unknown): unknown => content ?? '';

const callCell = (row: Row, column: Column<RowData>): unknown => {
  const { cell } = column.columnDef;

  return typeof cell === 'function' ? cell(cellContext(row as unknown as Row<RowData>, column)) : cell;
};

/**
 * Reads the callbacks of a row that shows nothing but text. It starts by just
 * calling them. Once a signal that one of them read has changed, or when one
 * fails or returns something else, the row follows each callback separately.
 */
export class StaticTexts {
  private sources?: StaticTextSources;
  private bound?: { readonly row: Row; readonly plan: RowPlan };
  /** Whether a signal changed since the callbacks ran, for a row that does not follow each of them. */
  private changed?: () => boolean;
  /** What the row showed before its plan changed. */
  private previous?: ReadonlyMap<Column<RowData>, PlainValue>;
  private readonly version = signal(0);

  public constructor(
    private readonly host: TextRow,
    private readonly injector: Injector,
    private readonly watch: StaticTextWatch
  ) {}

  public get row(): Row | undefined {
    return this.bound?.row;
  }

  /** Moving, resizing or hiding a column brings a new plan. Keep the text of the columns that stay. */
  public keep(plan: RowPlan | null): void {
    const { bound, changed } = this;
    const { values } = this.host;

    this.sources?.keep(plan?.texts ?? null);
    this.previous = undefined;

    if (!plan?.fixed || !plan.texts) this.forget();
    else if (bound && changed && values) {
      this.previous = new Map(bound.plan.values.flatMap(({ column, text }, index) => (text ? [[column, values[index]]] : [])));
    }
  }

  /** Whether a row shows the same text as before. */
  public compare(row: Row, plan: RowPlan): boolean {
    const { bound, host } = this;

    if (bound?.row === row) {
      // Nothing was published for this row, and a changed signal updates it by itself.
      if (host.values && bound.plan === plan) return true;

      if (this.reuse(row, plan)) return false;
    }

    this.forget();
    this.bound = { row, plan };

    if (this.sources || this.watch.found) return this.compareSources(row, plan);

    const same = this.compareOnce(row, plan);

    if (same !== null) return same;

    // The single call may have stored part of the new text already.
    this.compareSources(row, plan);

    return false;
  }

  /** Follow the signals of each callback from now on. */
  public follow(): void {
    if (this.bound && !this.compareSources(this.bound.row, this.bound.plan)) this.host.refreshText();
  }

  private forget(): void {
    this.bound = undefined;
    this.changed = undefined;
    this.previous = undefined;
    this.watch.delete(this);
  }

  /** Shows the same text in another arrangement of the columns, without calling any callback. */
  private reuse(row: Row, plan: RowPlan): boolean {
    const { changed, host, previous } = this;

    this.previous = undefined;

    if (!previous || !changed || untracked(changed)) return false;

    if (!plan.values.every(({ column, text }) => !text || previous.has(column))) return false;

    comparePlainValues(row, plan.values, host, ({ id, column, text }) => (text ? previous.get(column) : readField(row, id, true)));

    if (!host.values) return false;

    this.bound = { row, plan };

    return true;
  }

  /** Compares after calling every callback, or returns `null` when the row needs more than their text. */
  private compareOnce(row: Row, plan: RowPlan): boolean | null {
    const { host, injector } = this;
    const result = { called: false, failed: false, same: false };

    const read = ({ id, column, text }: PlannedValue, shown: PlainValue | undefined): unknown => {
      // Reading a plain value would subscribe to the whole table.
      if (!text) return readField(row, id, true);

      try {
        return toText(callCell(row, column));
      } catch {
        result.failed = true;

        return shown ?? '';
      }
    };

    // Angular only runs this again when a signal that a callback read has changed.
    const changed = computed(() => {
      if (result.called) return true;

      result.called = true;
      result.same = runInInjectionContext(injector, () => comparePlainValues(row, plan.values, host, read));

      return false;
    });

    untracked(changed);

    if (result.failed || !host.values) return null;

    this.changed = changed;
    this.watch.add(this, changed);

    return result.same;
  }

  private compareSources(row: Row, plan: RowPlan): boolean {
    const sources = this.sources ?? this.createSources();

    const same = comparePlainValues(row, plan.values, this.host, ({ id, column, text }, shown) => {
      if (!text) return row.getValue(id);

      const content = sources.get(row, column).peek();

      // The effect reports the error. Until the callback works again, the old text stays.
      return content === unavailable ? (shown ?? '') : toText(content);
    });

    if (this.host.values) untracked(() => this.version.update((version) => version + 1));

    return same;
  }

  private createSources(): StaticTextSources {
    const { host, injector } = this;
    const sources = new StaticTextSources(injector);

    // The general cells take over what this row already read.
    host.contents.sources = sources;
    this.sources = sources;

    untracked(() =>
      effect(
        () => {
          this.version();

          // General cells follow signals on their own.
          if (this.bound && host.values) this.refresh(this.bound, host.values, sources);
        },
        { injector }
      )
    );

    return sources;
  }

  /** A callback that throws must not stop the row's other cells from following their signals. */
  private refresh({ row, plan }: { row: Row; plan: RowPlan }, values: PlainValue[], sources: StaticTextSources): void {
    const errors: unknown[] = [];
    let changed = false;

    for (const [index, { column, text }] of plan.values.entries()) {
      if (!text) continue;

      try {
        const content = toText(sources.get(row, column).read());

        if (content === unavailable || Object.is(content, values[index])) continue;

        changed = true;

        if (isPlainValue(content)) values[index] = content;
        else this.host.values = null;
      } catch (error) {
        errors.push(error);
      }
    }

    // An error ends this pass, so show the row first.
    if (changed || errors.length) untracked(() => this.host.refreshText());

    if (errors.length) throw errors[0];
  }
}
