import { Directive, inject, input } from '@angular/core';

import { ɵNAT_TABLE_ROW_STEPS as NAT_TABLE_ROW_STEPS } from 'ng-advanced-table';

import { NatTableRowStepper } from '../domain-logic/table-row-stepper.service';
import { DEFAULT_FIRST_ROWS, firstRowsAttribute } from '../utils/row-steps.util';

/**
 * Shows the first rows of a large `NatTable` at once and draws the rest in
 * short steps right after. Without it, no row appears before all are ready.
 *
 * Set it to a few more rows than fit on the screen. A bare attribute means 30,
 * and 0 turns it off. Sorting also shows the visible rows first. Rows that hold
 * more than text stay on the page meanwhile, and show new values in steps too.
 * Between sub-headers, such rows move in one go.
 *
 * Until the last step, find in page reaches only the rows that are drawn.
 * Printing, server rendering and hydration always draw every row.
 */
@Directive({
  selector: 'nat-table[natTableFirstRows]',
  providers: [NatTableRowStepper, { provide: NAT_TABLE_ROW_STEPS, useExisting: NatTableRowStepper }],
  host: { '(window:beforeprint)': 'drawAll()' }
})
export class NatTableFirstRows {
  /** 0 or `false` shows all. A new number counts from the next change of the rows. */
  public readonly natTableFirstRows = input(DEFAULT_FIRST_ROWS, { transform: firstRowsAttribute });

  private readonly stepper = inject(NatTableRowStepper);

  public constructor() {
    this.stepper.firstRows = this.natTableFirstRows;
  }

  /** The browser prints right after this event and does not wait for the next step. */
  protected drawAll(): void {
    this.stepper.finish();
  }
}
