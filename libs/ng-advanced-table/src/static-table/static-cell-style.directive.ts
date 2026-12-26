import { Directive, input } from '@angular/core';

/**
 * Binds the prebuilt styles of a column to one of its text cells. A column
 * that needs none passes `null` or an empty object.
 */
@Directive({
  selector: '[natStaticCellStyle]',
  host: { '[style]': 'natStaticCellStyle()' }
})
export class NatStaticCellStyle {
  public readonly natStaticCellStyle = input.required<Readonly<Record<string, string>> | null>();
}
