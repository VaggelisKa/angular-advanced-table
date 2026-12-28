import { NgTemplateOutlet } from '@angular/common';
import type { AfterContentChecked, DoCheck, EmbeddedViewRef } from '@angular/core';
import { Component, Directive, Injector, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { StaticRow } from './static-row-cell';
import type { Item } from './static-row-order';
import { firstStep } from './static-row-order';
import { NatStaticScroll } from './static-scroll.directive';
import { StaticTextWatch } from './static-text-watch';

/**
 * Angular refreshes templates rendered in other components whenever their declaration view runs, so
 * detach this declaration, never the components.
 */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate implements AfterContentChecked, DoCheck {
  /** Runs `show` in the template pass without an extra node. */
  public readonly natStaticTemplate = input<unknown>();
  /** Whether the body started with rows of components. It keeps them when the columns change. */
  public rich?: boolean;
  public cells!: TemplateRef<unknown>;
  public readonly scroll = inject(NatStaticScroll);

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private readonly state = inject(NatTableState);
  private texts?: StaticTextWatch;

  public get watch(): StaticTextWatch {
    return (this.texts ??= untracked(() => new StaticTextWatch(this.injector, this.state.bodyRows)));
  }

  public unstyled?: { styleCells(): void };
  /** An error ended the last pass, so any row can still show what it did before that. */
  public interrupted = false;
  /** What the rows show. A sort can show the items in another order first. */
  public items: readonly Item[] = [];
  /** The final places of the rows, if they differ from their places among the items. */
  public places?: ReadonlyMap<Item['id'], number> | null;
  private first?: readonly Item[];
  private checking = false;
  private rows?: EmbeddedViewRef<unknown>;

  public ngDoCheck(): void {
    this.checking = true;
  }

  public ngAfterContentChecked(): void {
    this.unstyled?.styleCells();
    this.checking = false;
  }

  /** A sort can move the rows in two steps. Nothing else on the page sees the first one. */
  public show(
    items: readonly Item[],
    places: ReadonlyMap<string, number> | null,
    rich: boolean,
    richRows: TemplateRef<unknown>,
    textRows: TemplateRef<unknown>
  ): void {
    // Keep these rows: replacing them when a neighboring column changes would discard focused
    // controls and drafts.
    this.rows ??= untracked(() => {
      this.rich = rich;
      this.container.createEmbeddedView(this.template).detach();

      return this.container.createEmbeddedView(rich ? richRows : textRows);
    });
    this.interrupted = this.checking;
    this.unstyled = undefined;
    this.places = places;
    this.first = firstStep(this.items, items);

    if (!this.first) return;

    this.places ??= new Map(items.map(({ id }, place) => [id, place]));

    try {
      this.rows.detectChanges();
      this.first = undefined;
    } finally {
      this.places = places;

      // An error must not leave the rows in this order.
      if (this.first) {
        this.first = undefined;
        this.checking = true;
        this.rows.detectChanges();
      }
    }
  }

  /** Called where the rows render, so that `items` is what the page shows, also after an error. */
  public order<TItem extends Item>(items: readonly TItem[]): readonly TItem[] {
    this.items = this.first ?? items;

    return this.items as readonly TItem[];
  }
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells<TData extends RowData> {
  public readonly natStaticCells = input.required<readonly Row<TData>[]>();

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatStaticCells<TData>,
    _context: unknown
  ): _context is { $implicit: Row<TData>; rowIndex: number; body: StaticRow } {
    void _directive;
    void _context;

    return true;
  }

  public constructor() {
    inject(NatStaticTemplate).cells = inject(TemplateRef);
  }
}

/** A component boundary lets child signals refresh without revisiting unchanged bindings. */
@Component({
  selector: 'tr[natStaticBody]',
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="natStaticBody()" [ngTemplateOutletContext]="context" />',
  exportAs: 'natStaticBody'
})
export class NatStaticBody {
  public readonly natStaticBody = input.required<TemplateRef<unknown>>();
  public readonly record = input.required<unknown>();
  public readonly plan = input.required<object | null>();
  public readonly context: { $implicit?: object; rowIndex: number; body: NatStaticBody } = {
    rowIndex: 0,
    body: this
  };

  public readonly contents = new StaticContents(inject(Injector));

  private live = false;
  private bound?: { row: Row; plan: RowPlan | null };
  private mutable?: { plan: RowPlan; values: unknown[] | null; version: number };

  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: RowPlan | null): TData | object | number {
    this.context.$implicit = row;
    this.context.rowIndex = index;
    const live = this.live;
    const known = this.updateContents(row as Row, plan);

    this.live = false;

    if (plan?.immutable === false) return this.compare(row, plan, known);

    if (this.mutable) this.mutable = undefined;

    return plan && !live ? row.original : { row };
  }

  public bindSubHeader(subHeader: object): object {
    this.context.$implicit = subHeader;

    // Its template can read anything, so render it on every pass.
    return {};
  }

  private updateContents(row: Row, plan: RowPlan | null): boolean {
    const { bound } = this;

    if (bound?.row === row && bound.plan === plan) return true;

    if (plan && bound?.plan === plan) this.contents.update(row);

    this.bound = { row, plan };

    return false;
  }

  /** A republished mutable row needs fresh accessor reads even if the record is identical. */
  private compare<TData extends RowData>(row: Row<TData>, plan: RowPlan, known: boolean): number {
    if (this.mutable?.plan !== plan) this.mutable = { plan, values: null, version: 0 };

    // The same row returns the values it cached.
    if (!(known && this.mutable.values) && !comparePlainValues(row, plan.values, this.mutable, this.contents)) this.mutable.version++;

    return this.mutable.version;
  }

  public liveContext<T>(context: T): T {
    this.live = true;

    return context;
  }
}
