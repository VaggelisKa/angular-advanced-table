import type { Injector } from '@angular/core';
import { effect, runInInjectionContext, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { keepResult, runOnce, takeResult } from './static-callback-result';
import type { PlainValue, PlannedValue, RowPlan } from './static-cell.type';
import { cellContext, comparePlainValues, isPlainValue, readField } from './static-cell.util';
import { StaticTextSources, isShown, unavailable } from './static-content-source';
import type { StaticTextWatch } from './static-text-watch';

type TextRow = {
  /** What the row shows, or `null` while it needs its general cells. */
  values: PlainValue[] | null;
  readonly contents: { sources?: StaticTextSources };
  /** Shows changed values, or the general cells once there are none. */
  refreshText(): void;
};

/** Text from an earlier call, and whether a signal that it read has changed. */
type KnownTexts = { readonly texts: ReadonlyMap<Column<RowData>, PlainValue>; readonly changed: () => boolean };

/** A callback can return nothing for some rows. */
const toText = (content: unknown): unknown => content ?? '';

const callCell = (row: Row, column: Column<RowData>): unknown => {
  const { cell } = column.columnDef;
  const known = takeResult(row, column);

  if (known?.failure) throw known.failure.error;

  if (known) return known.content;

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
  private previous?: KnownTexts;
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

    if (bound && changed && values) {
      const texts = bound.plan.values.flatMap(({ column, text }, index) => (text ? [[column, values[index]] as const] : []));

      if (plan?.fixed && plan.texts) this.previous = { texts: new Map(texts), changed };
      // The row gets general cells, for example beside a new column that shows components.
      else {
        for (const [column, content] of texts) {
          if (isShown(column)) keepResult(bound.row, column, { content, stale: changed });
        }
      }
    }

    if (!plan?.fixed || !plan.texts) this.forget();
  }

  public destroy(): void {
    this.sources?.keep(null);
    this.forget();
  }

  /** Whether a row shows the same text as before. */
  public compare(row: Row, plan: RowPlan): boolean {
    const { bound, host } = this;

    // Nothing was published for this row, and a changed signal updates it by itself.
    if (host.values && bound?.row === row && bound.plan === plan) return true;

    const known = bound?.row === row ? this.previous : undefined;
    const current = known && !untracked(known.changed) ? known : undefined;

    this.forget();
    this.bound = { row, plan };

    if (this.sources || (this.watch.found && !current)) return this.compareSources(row, plan);

    const same = this.compareOnce(row, plan, current);

    // The first call may have stored part of the new text already.
    if (same === null) this.compareSources(row, plan);

    // Another arrangement of the columns needs a new check of the view.
    return !!same && !current;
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

  /**
   * Compares after calling every callback that `known` has no text for. Returns
   * `null` when the row needs more than text. Its other cells then take over
   * what the callbacks returned.
   */
  private compareOnce(row: Row, plan: RowPlan, known?: KnownTexts): boolean | null {
    const { host, injector } = this;
    const contents: unknown[] = [];
    let same = false;

    const read = ({ id, column, text }: PlannedValue): unknown => {
      // Reading a plain value would subscribe to the whole table.
      if (!text) return readField(row, id, true);

      const content = known?.texts.has(column) ? known.texts.get(column) : toText(callCell(row, column));

      contents.push(content);

      return content;
    };

    const called = runOnce(() => {
      same = runInInjectionContext(injector, () => comparePlainValues(row, plan.values, host, read));
    });
    const changed = known ? (): boolean => known.changed() || called() : called;

    if (!host.values) {
      const columns = plan.values.filter(({ text }) => text);

      for (const [index, content] of contents.entries()) keepResult(row, columns[index].column, { content, stale: changed });

      return null;
    }

    this.changed = changed;
    this.watch.add(this, changed);

    return same;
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
