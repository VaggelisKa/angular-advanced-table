import { Directive, output } from '@angular/core';

/**
 * Content that forms its own layer paints over the stretched activator button, so the list uses
 * these clicks to keep pointer activation working there.
 */
@Directive({
  selector: '[natListPointerSurface]',
  host: {
    '(click)': 'surfaceClick.emit($event)'
  }
})
export class NatListPointerSurface {
  public readonly surfaceClick = output<MouseEvent>();
}
