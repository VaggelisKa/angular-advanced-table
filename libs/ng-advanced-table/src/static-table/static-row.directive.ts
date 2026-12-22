import type { OnInit } from '@angular/core';
import { Component, Directive, TemplateRef, ViewContainerRef, inject, viewChild } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';

/**
 * One embedded view per keyed row. Keep its cells in the table's style scope
 * and leave the row itself (selection, activation and order) live. Only a
 * view that last rendered entirely as primitive text can skip a check.
 */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow {
  private readonly view = inject(ViewContainerRef).createEmbeddedView(inject(TemplateRef));
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private detached = false;

  /**
   * Bind the current live row before Angular visits its embedded cells.
   * Passing the plan directly avoids two input signals per mounted row.
   */
  public bind<TData extends RowData>(row: Row<TData>, plan: object | null): Row<TData> {
    if (!plan && !this.previousPlan && !this.detached) return row;

    const skip = plan !== null && plan === this.previousPlan && Object.is(row.original, this.previousRecord);

    if (skip !== this.detached) {
      if (skip) {
        this.view.detach();
      } else {
        this.view.reattach();
      }

      this.detached = skip;
    }

    this.previousPlan = plan;
    this.previousRecord = plan ? row.original : undefined;

    return row;
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;
    this.previousRecord = undefined;

    return context;
  }
}

// Keep the cells attached under an Angular component boundary. Skipping the
// declaration view skips its bindings without blocking signals in child views.
@Component({ selector: 'tr[natStaticBody]', template: '<ng-container #cells />' })
export class NatStaticBody {
  public readonly cells = viewChild.required('cells', { read: ViewContainerRef });
}

@Directive({ selector: 'ng-template[natStaticCells]' })
export class NatStaticCells implements OnInit {
  private readonly body = inject(NatStaticBody);
  private readonly template = inject(TemplateRef);

  public ngOnInit(): void {
    this.body.cells().createEmbeddedView(this.template);
  }
}
