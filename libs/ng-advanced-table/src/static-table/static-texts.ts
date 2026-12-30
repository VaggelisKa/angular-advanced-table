import type { Injector } from '@angular/core';
import { effect, runInInjectionContext, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import { cellRecovered, reportCellError } from '../domain-logic/table-cell-errors.service';
import type { Check, KnownTexts } from './static-callback-result';
import { anyOf, callCell, keepText, readTexts, runOnce, toText } from './static-callback-result';
import type { PlannedValue, RowPlan } from './static-cell.type';
import { comparePlainValues, failedValue, isPlainValue, readField } from './static-cell.util';
import { StaticTextSources, isShown, unavailable } from './static-content-source';
import type { StaticTextWatch } from './static-text-watch';

type TextRow = {
  /** `null` while the row needs its general cells. */
  values: unknown[] | null;
  readonly contents: { sources?: Pick<StaticTextSources, 'find'> };
  refreshText(): void;
};

/**
 * Starts by just calling the callbacks. Follows each one separately once a signal that one of them
 * read has changed, or when one returns something other than text.
 */
export class StaticTexts {
  private sources?: StaticTextSources;
  private bound?: { readonly row: Row; readonly plan: RowPlan };
  private changed?: Check;
  private checks?: ReadonlyMap<Column<RowData>, Check>;
  private previous?: KnownTexts;
  private readonly version = signal(0);

  public constructor(
    private readonly host: TextRow,
    public readonly injector: Injector,
    private readonly watch: StaticTextWatch
  ) {}

  public get row(): Row | undefined {
    return this.bound?.row;
  }

  /** Moving, resizing or hiding a column brings a new plan, and the columns that stay keep their text. */
  public keep(plan: RowPlan | null): void {
    const { bound, changed, checks, host } = this;
    const known = bound && changed && host.values ? readTexts(bound.plan, host.values, changed, checks) : undefined;

    this.sources?.keep(plan?.texts ?? null);
    this.previous = known;

    if (plan?.texts) return;

    if (bound && known) {
      for (const [column, { text, changed: stale }] of known) {
        if (isShown(column)) keepText(bound.row, column, text, stale);
      }
    }

    this.forget();
  }

  public destroy(): void {
    this.sources?.keep(null);
    this.forget();
  }

  public compare(row: Row, plan: RowPlan): boolean {
    const { bound, host } = this;

    // Nothing was published for this row, and a changed signal updates it by itself.
    if (host.values && bound?.row === row && bound.plan === plan) return true;

    const known = bound?.row === row ? this.previous : undefined;
    const current = known && !untracked(anyOf([...known.values()].map(({ changed }) => changed))) ? known : undefined;

    this.forget();
    this.bound = { row, plan };

    if (this.sources || (this.watch.found && !current)) return this.compareSources(row, plan);

    const same = this.compareOnce(row, plan, current);

    // The first call may have stored part of the new text already.
    if (same === null) this.compareSources(row, plan);

    // Another arrangement of the columns needs a new check of the view.
    return !!same && !current;
  }

  public follow(): void {
    if (this.bound && !this.compareSources(this.bound.row, this.bound.plan)) this.host.refreshText();
  }

  private forget(): void {
    this.bound = undefined;
    this.changed = undefined;
    this.checks = undefined;
    this.previous = undefined;
    this.watch.delete(this);
  }

  /**
   * Returns `null` when the row needs more than text. Its other cells then take over what the
   * callbacks returned.
   */
  private compareOnce(row: Row, plan: RowPlan, known?: KnownTexts): boolean | null {
    const { host, injector } = this;
    const contents: unknown[] = [];
    let same = false;

    const read = ({ id, column, text }: PlannedValue): unknown => {
      // Reading a plain value would subscribe to the whole table.
      if (!text) return readField(row, id, true, this);

      const shown = known?.get(column);
      const content = shown ? shown.text : this.read(row, column, () => callCell(row, column));

      contents.push(content);

      return content;
    };

    const called = runOnce(() => {
      same = runInInjectionContext(injector, () => comparePlainValues(row, plan.values, host, this, read));
    });
    // Moving columns must not pile up checks, so only the columns that show bring theirs.
    const checks = known && new Map(plan.values.map(({ column }) => [column, known.get(column)?.changed ?? called]));
    const changed = checks ? anyOf(checks.values()) : called;

    if (!host.values) {
      const columns = plan.values.filter(({ text }) => text);

      for (const [index, content] of contents.entries()) keepText(row, columns[index].column, content, changed);

      return null;
    }

    this.changed = changed;
    this.checks = checks;
    this.watch.add(this, changed);

    return same;
  }

  /** A cell that fails goes blank, so that the other cells still update. */
  private read(row: Row, column: Column<RowData>, read: () => unknown): unknown {
    try {
      const text = toText(read());

      // Anything else can still fail when the cell renders it.
      if (isPlainValue(text)) cellRecovered(row, column.id);

      return text;
    } catch (error) {
      reportCellError(this, row, column.id, error);

      return failedValue;
    }
  }

  private compareSources(row: Row, plan: RowPlan): boolean {
    const sources = this.sources ?? this.createSources();

    const same = comparePlainValues(row, plan.values, this.host, this, ({ id, column, text }, shown) => {
      if (!text) return readField(row, id, false, this);

      const content = this.read(row, column, () => untracked(sources.get(row, column).read));

      return content === unavailable ? (shown ?? '') : content;
    });

    if (this.host.values) untracked(() => this.version.update((version) => version + 1));

    return same;
  }

  private createSources(): StaticTextSources {
    const { host, injector } = this;
    const sources = new StaticTextSources(injector);

    host.contents.sources = sources;
    this.sources = sources;

    untracked(() =>
      effect(
        () => {
          this.version();

          if (this.bound && host.values) this.refresh(this.bound, host.values, sources);
        },
        { injector }
      )
    );

    return sources;
  }

  private refresh({ row, plan }: { row: Row; plan: RowPlan }, values: unknown[], sources: StaticTextSources): void {
    let changed = false;

    for (const [index, { column, text }] of plan.values.entries()) {
      if (!text) continue;

      const content = this.read(row, column, sources.get(row, column).read);

      if (content === unavailable || Object.is(content, values[index])) continue;

      changed = true;

      if (content === failedValue || isPlainValue(content)) values[index] = content;
      else this.host.values = null;
    }

    if (changed) untracked(() => this.host.refreshText());
  }
}
