import type { ComponentRef, OnChanges, Type } from '@angular/core';
import { Directive, ViewContainerRef, inject, input } from '@angular/core';

import { failedValue } from './static-cell.util';

/** Angular owns the view and its lifetime. Only changed bindings reach setInput. */
@Directive({ selector: '[natStaticValue]' })
export class NatStaticValue implements OnChanges {
  public readonly natStaticValue = input.required<Type<unknown>>();
  public readonly value = input.required<unknown>();

  private readonly container = inject(ViewContainerRef);
  private ref?: ComponentRef<unknown>;

  public ngOnChanges(): void {
    const component = this.natStaticValue();
    const value = this.value();

    if (value === failedValue) {
      this.container.clear();
      this.ref = undefined;

      return;
    }

    if (this.ref?.componentType !== component) {
      this.container.clear();
      this.ref = this.container.createComponent(component);
    }

    this.ref.setInput('value', value);
  }
}
