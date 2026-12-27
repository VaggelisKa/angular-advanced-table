import { Directive, Injector, inject } from '@angular/core';

/**
 * A template is declared in the consumer's view, so without this its directives cannot inject what
 * the renderer provides around the cell, such as the Aria grid cell that `ngGridCellWidget`
 * requires.
 */
@Directive({
  selector: '[natTableCellTemplateInjector]',
  exportAs: 'natTableCellTemplateInjector'
})
export class NatTableCellTemplateInjector {
  public readonly injector = inject(Injector);
}
