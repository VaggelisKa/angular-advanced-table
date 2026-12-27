import type { AfterContentChecked, DoCheck, OnInit } from '@angular/core';
import { Component, Directive, Injector, TemplateRef, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import type { RowPlan } from './static-cell.type';
import { comparePlainValues } from './static-cell.util';
import { StaticContents } from './static-contents';
import type { StaticRow } from './static-row-cell';
import { NatStaticRowCells } from './static-row-cells.directive';
import { NatStaticScroll } from './static-scroll.directive';
import { StaticTextWatch } from './static-text-watch';

/**
 * Angular refreshes templates rendered in other components whenever their declaration view runs, so
 * detach this declaration, never the components.
 */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate implements AfterContentChecked, DoCheck, OnInit {
  public readonly natStaticTemplate = input.required<boolean>();
  public componentRows = false;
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
  private checking = false;
  private announced = false;

  public ngDoCheck(): void {
    this.findInterruption();
    this.checking = true;
    this.announced = true;
  }

  /**
   * Not `ngDoCheck`: after an error in the very first pass, Angular leaves that hook out until a
   * pass completes.
   */
  public startRows(): void {
    if (!this.announced) this.findInterruption();

    this.announced = false;
  }

  public ngAfterContentChecked(): void {
    this.unstyled?.styleCells();
    this.unstyled = undefined;
    this.interrupted = false;
    this.checking = false;
  }

  public ngOnInit(): void {
    // Keep this repeater: replacing it when a neighboring column changes would discard focused
    // controls and drafts. Components added to a text row need live bindings in that original repeater.
    this.componentRows = this.natStaticTemplate();
    this.container.createEmbeddedView(this.template).detach();
  }

  private findInterruption(): void {
    if (!this.checking) return;

    this.interrupted = true;
    this.unstyled = undefined;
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
  template: '<ng-template #outlet="natStaticRowCells" [natStaticRowCells]="outlet.show(template, this)" />',
  exportAs: 'natStaticBody'
})
export class NatStaticBody {
  public readonly record = input.required<unknown>();
  protected template!: TemplateRef<unknown>;
  public readonly contents = new StaticContents(inject(Injector));
  public readonly body = this;
  public rowIndex = 0;
  public $implicit?: object;
  public values: unknown[] | null = null;

  private plan?: RowPlan | null;
  private version = 0;
  private live = false;

  public bind<TData extends RowData>(
    row: Row<TData>,
    index: number,
    plan: RowPlan | null,
    template: TemplateRef<unknown>
  ): object | number {
    const previous = this.$implicit as Row | undefined;

    this.$implicit = row;
    this.rowIndex = index;
    this.template = template;

    if (this.plan !== plan) {
      this.values = null;
      this.live = true;
      this.plan = plan;
    } else if (plan && previous !== this.$implicit) this.contents.update(row as Row);

    if (!plan) return { row };

    if (plan.immutable) {
      if (this.live || !Object.is(row.original, previous?.original)) this.version++;
    } else if (!(previous === this.$implicit && this.values) && !comparePlainValues(row, plan.values, this, this.contents)) {
      this.version++;
    }

    this.live = false;

    return this.version;
  }

  public bindSubHeader(subHeader: object, template: TemplateRef<unknown>): object {
    this.$implicit = subHeader;
    this.template = template;

    return {};
  }

  public liveContext<T>(context: T): T {
    this.live = true;

    return context;
  }
}
