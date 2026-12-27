import { Directive, input } from '@angular/core';

/**
 * Consumers position fields via `--nat-list-item-areas`. In the `flow` item layout this also writes
 * the consumer's `--nat-list-field-width-<column-id>` token to the `--sys-*` bridge that the
 * flex-basis rule reads.
 */
@Directive({
  selector: '[natListFieldArea]',
  host: {
    '[style.grid-area]': 'natListFieldArea()',
    '[style.--sys-nat-table-list-field-width]': 'natListFieldWidth()'
  }
})
export class NatListFieldArea {
  public readonly natListFieldArea = input.required<string>();
  /** `null` in the `grid` layout. */
  public readonly natListFieldWidth = input<string | null>(null);
}
