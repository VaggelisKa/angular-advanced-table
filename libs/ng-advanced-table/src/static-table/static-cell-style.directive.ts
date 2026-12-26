import { Directive, input } from '@angular/core';

/**
 * Binds the prebuilt styles of a column to one of its text cells. An unstyled
 * column in a row with other styled ones passes `null`.
 */
@Directive({
  selector: '[natStaticCellStyle]',
  host: { '[style]': 'natStaticCellStyle()' }
})
export class NatStaticCellStyle {
  public readonly natStaticCellStyle = input.required<Readonly<Record<string, string>> | null>();
}
