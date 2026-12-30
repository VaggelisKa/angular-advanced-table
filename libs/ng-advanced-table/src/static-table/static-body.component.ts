import { isPlatformServer } from '@angular/common';
import type { AfterContentChecked, DoCheck, EmbeddedViewRef } from '@angular/core';
import { Component, Directive, Injector, PLATFORM_ID, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { StaticRow } from './static-row-cell';
import { NatStaticRowCells } from './static-row-cells.directive';
import type { Item } from './static-row-order';
import { firstStep } from './static-row-order';
import type { TakenRows } from './static-row-takeover';
import { takeOverRows } from './static-row-takeover';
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
  /** A grid has none, because its rows keep their cells. */
  public readonly scroll = inject(NatStaticScroll, { optional: true });

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(TemplateRef);
  private readonly injector = inject(Injector);
  private readonly state = inject(NatTableState);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));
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

  /**
   * Called where the rows render, so that `items` is what the page shows, also after an error.
   * Without `takenRows` no row takes over an element: components would keep the state of another
   * record, and a virtual grid reuses its rows itself.
   */
  public order<TItem extends Item>(items: readonly TItem[], takenRows?: TakenRows): readonly TItem[] {
    const shown = this.items;

    this.items = this.first ?? items;

    if (takenRows && !this.isServer) {
      takeOverRows(shown, this.items, takenRows, (this.container.element.nativeElement as Node).parentNode as HTMLTableSectionElement);
    }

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
  imports: [NatStaticRowCells],
  template: '<ng-template #content="natStaticRowCells" [natStaticRowCells]="content.show(template, this)" />',
  exportAs: 'natStaticBody'
})
export class NatStaticBody implements StaticRow {
  /** Runs `bind` in the template pass. A new object refreshes the row. */
  public readonly natStaticBody = input.required<object>();

  // The row is the context of its own template, which saves an object per row.
  public readonly body = this;
  public $implicit?: object;
  public rowIndex = 0;

  public readonly contents = new StaticContents(inject(Injector));
  public values: unknown[] | null = null;
  protected template!: TemplateRef<unknown>;

  private plan?: RowPlan | null;
  private version: object = {};

  public bind<TData extends RowData>(row: Row<TData>, index: number, plan: RowPlan | null, template: TemplateRef<unknown>): object {
    const previous = this.$implicit as Row<TData> | undefined;

    this.$implicit = row;
    this.rowIndex = index;
    this.template = template;

    if (plan !== this.plan) {
      this.plan = plan;
      this.values = null;
      this.version = {};
    } else if (plan && row !== previous) {
      this.contents.update(row as Row);
    }

    if (!plan || !this.isUnchanged(row, plan, previous)) this.version = {};

    return this.version;
  }

  /** A republished mutable row needs fresh accessor reads even if the record is identical. */
  private isUnchanged<TData extends RowData>(row: Row<TData>, plan: RowPlan, previous?: Row<TData>): boolean {
    if (plan.immutable) return Object.is(row.original, previous?.original);

    // The same row returns the values it cached.
    return (row === previous && !!this.values) || comparePlainValues(row, plan.values, this, this.contents);
  }

  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>): object {
    this.$implicit = subHeader;
    this.template = template;

    // Its template can read anything, so render it on every pass.
    return {};
  }

  public liveContext<T>(context: T): T {
    this.version = {};

    return context;
  }
}
