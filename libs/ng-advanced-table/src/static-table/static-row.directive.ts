import { NgTemplateOutlet } from '@angular/common';
import type { TemplateRef } from '@angular/core';
import { Component, Directive, TemplateRef as Template, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';

/** The declaration stays in the table's style scope. Only its outlets refresh the cells. */
@Directive({ selector: 'ng-template[natStaticTemplate]', exportAs: 'natStaticTemplate' })
export class NatStaticTemplate {
  public cells!: TemplateRef<unknown>;

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject(Template);

  public get(): TemplateRef<unknown> {
    if (!this.cells) untracked(() => this.container.createEmbeddedView(this.template).detach());

    return this.cells;
  }
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells {
  public constructor() {
    inject(NatStaticTemplate).cells = inject(Template);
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
  public readonly plan = input.required<object>();
  public readonly context: { $implicit: NatStaticBody } = { $implicit: this };
  public row!: Row;
  public rowIndex = 0;

  public bind<TData extends RowData>(row: Row<TData>, index: number): TData {
    this.row = row as Row;
    this.rowIndex = index;
    return row.original;
  }

  public liveContext<T>(context: T): T {
    return context;
  }
}

@Directive({ selector: 'ng-container[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow {
  private readonly container = inject(ViewContainerRef);
  private view?: ReturnType<ViewContainerRef['createEmbeddedView']>;
  private previousPlan: object | null = null;
  private detached = false;
  public row!: Row;
  public rowIndex = 0;

  public bind<TData extends RowData>(template: TemplateRef<unknown>, row: Row<TData>, index: number, plan: object | null): string {
    const skip = plan !== null && plan === this.previousPlan && Object.is(row.original, this.row.original);

    this.row = row as Row;
    this.rowIndex = index;
    this.view ??= untracked(() => this.container.createEmbeddedView(template, { $implicit: this }));
    if (skip !== this.detached) {
      if (skip) this.view.detach();
      else this.view.reattach();
      this.detached = skip;
    }

    this.previousPlan = plan;
    return row.id;
  }

  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    return context;
  }
}
