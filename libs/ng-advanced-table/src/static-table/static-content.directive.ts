import type { OnDestroy } from '@angular/core';
import {
  Directive,
  Injector,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  input,
  runInInjectionContext,
  signal,
  untracked
} from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Column, Row } from '../common/table-features.type';
import type { StaticCellContext } from './static-cell-injector';
import { cellContext } from './static-cell.util';
import type { StaticContentHost, StaticContentView } from './static-content-view';
import { createStaticContentView } from './static-content-view';

/**
 * The custom cells of one row. A single effect follows the signals that their
 * callbacks read, and each cell only renders when its own content changed.
 */
export class StaticContents {
  private readonly cells = new Set<NatStaticContent>();
  private readonly version = signal(0);
  private watching = false;

  /** The injector places the effect in the row's view, ahead of its cells. */
  public constructor(private readonly injector: Injector) {}

  public add(cell: NatStaticContent): void {
    this.cells.add(cell);

    if (this.watching) {
      this.refresh();

      return;
    }

    this.watching = true;
    effect(
      () => {
        this.version();
        this.refreshCells();
      },
      { injector: this.injector }
    );
  }

  public delete(cell: NatStaticContent): void {
    this.cells.delete(cell);
  }

  /** Hand over a new row without a template pass. */
  public update(row: Row): void {
    if (!this.cells.size) return;

    for (const cell of this.cells) cell.setRow(row);

    this.refresh();
  }

  /** Have the row's effect visit the cells again, so that it follows the signals of new callbacks. */
  public refresh(): void {
    untracked(() => this.version.update((version) => version + 1));
  }

  /** A callback that throws must not stop the row's other cells from following their signals. */
  private refreshCells(): void {
    const errors: unknown[] = [];

    for (const cell of this.cells) {
      try {
        cell.refresh();
      } catch (error) {
        errors.push(error);
      }
    }

    if (errors.length) throw errors[0];
  }
}

/**
 * A row's effect runs ahead of its template, which still has to remove or rebind
 * the cells of replaced and hidden columns. Do not call their callbacks again.
 */
const outdated = Symbol('outdated');

const isShown = (column: Column<RowData>): boolean =>
  untracked(() => column.table.getColumn(column.id) === column && column.getIsVisible());

type BoundCell = { row: Row; readonly column: Column<RowData>; readonly contents: StaticContents };

/**
 * Renders a column's `cell` like TanStack's `flexRender`, without effects of its
 * own. A new row always calls the callback again and checks its component in
 * place. Component rows hand their cells the new row, so when their other values
 * are equal they need no template pass.
 */
@Directive({ selector: 'ng-template[natStaticContent]', exportAs: 'natStaticContent' })
export class NatStaticContent implements OnDestroy, StaticContentHost {
  /** Runs `bind` in the template pass without an extra node. */
  public readonly natStaticContent = input<unknown>();

  public readonly container = inject(ViewContainerRef);
  public readonly text = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
  public readonly injector = inject(Injector);

  private bound?: BoundCell;
  // Replaced with each row. That costs less than a context signal per cell.
  private source?: { readonly context: StaticCellContext; readonly read: () => unknown };
  private rendered?: { readonly context: StaticCellContext; readonly content: unknown };
  private view: StaticContentView | null = null;
  private failure?: { readonly error: unknown };

  public bind<TData extends RowData>(row: Row<TData>, column: Column<TData>, contents: StaticContents): void {
    const { bound } = this;

    if (bound && (bound.row as unknown) === row && (bound.column as unknown) === column) return;

    this.bound = { row: row as unknown as Row, column: column as unknown as Column<RowData>, contents };
    this.source = undefined;

    // A replaced callback starts with new content, like in `flexRender`.
    const replaced = !!bound && bound.column.columnDef.cell !== this.bound.column.columnDef.cell;

    // The row's effect may have run already, and an error elsewhere can end this
    // pass, so render now. The effect then follows the new callback's signals.
    // Removing content writes signals too, such as the app's queries inside a template.
    untracked(() => {
      if (replaced) this.clear();

      if (bound) contents.refresh();
      else contents.add(this);

      this.refresh();
    });
  }

  public ngOnDestroy(): void {
    this.bound?.contents.delete(this);
  }

  public setRow(row: Row): void {
    if (this.bound) this.bound.row = row;

    this.source = undefined;
  }

  /** Reads the callback in the caller's reactive context and renders outside it. */
  public refresh(): void {
    if (!this.bound) return;

    if (!this.source) {
      this.source = this.createSource(this.bound);
      this.failure = undefined;
    }

    const { context, read } = this.source;
    const { rendered } = this;
    let content: unknown;

    try {
      content = read();
    } catch (error) {
      // A neighbor's signal visits this cell too. Report each failure once.
      if (this.failure && Object.is(this.failure.error, error)) return;

      this.failure = { error };

      throw error;
    }

    if (content === outdated) return;

    if (rendered?.context === context && Object.is(rendered.content, content)) return;

    this.rendered = { context, content };
    untracked(() => {
      if (this.view?.update(content, context)) return;

      this.clear();
      this.view = createStaticContentView(this, content, context);
    });
  }

  private clear(): void {
    this.view = null;
    this.container.clear();
  }

  private createSource({ row, column }: BoundCell): { context: StaticCellContext; read: () => unknown } {
    const context = cellContext(row as unknown as Row<RowData>, column);
    const { cell } = column.columnDef;

    return {
      context,
      read: computed(() => {
        if (typeof cell !== 'function') return cell;

        return isShown(column) ? runInInjectionContext(this.injector, () => cell(context) as unknown) : outdated;
      })
    };
  }
}
