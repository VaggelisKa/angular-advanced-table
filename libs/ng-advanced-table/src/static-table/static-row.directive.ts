import type { DoCheck } from '@angular/core';
import { Directive, TemplateRef, ViewContainerRef, inject, input } from '@angular/core';

/**
 * One embedded view per keyed row. Keep its cells in the table's style scope
 * and leave the row itself (selection, activation and order) live. Only a
 * view that last rendered entirely as primitive text can skip a check.
 */
@Directive({ selector: 'ng-template[natStaticRow]', exportAs: 'natStaticRow' })
export class NatStaticRow implements DoCheck {
  public readonly record = input.required<unknown>({ alias: 'natStaticRow' });
  public readonly plan = input.required<object | null>();

  private readonly view = inject(ViewContainerRef).createEmbeddedView(inject(TemplateRef));
  private previousRecord: unknown;
  private previousPlan: object | null = null;
  private detached = false;

  public ngDoCheck(): void {
    const plan = this.plan();
    const record = this.record();
    const skip = plan !== null && plan === this.previousPlan && Object.is(record, this.previousRecord);

    if (skip !== this.detached) {
      if (skip) {
        this.view.detach();
      } else {
        this.view.reattach();
      }

      this.detached = skip;
    }

    this.previousPlan = plan;
    this.previousRecord = record;
  }

  /** Even a plain accessor can yield a value that needs a live renderer. */
  public liveContext<T>(context: T): T {
    this.previousPlan = null;

    return context;
  }
}
