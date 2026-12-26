import { Directive, inject } from '@angular/core';

import { NatTableService } from '../domain-logic/table.service';
import { NatTableMousePress } from './mouse-press.service';
import { handleCellInteractionFocusIn, handleCellInteractionKeydown, keepSubHeaderControlKeys } from './utils/cell-interaction.util';

@Directive({
  selector: '[natTableCellInteraction]',
  host: {
    '(keydown)': 'onKeydown($event)',
    '(focusin)': 'onFocusIn($event)'
  }
})
export class NatTableCellInteraction {
  private readonly natTableService = inject(NatTableService);
  private readonly mousePress = inject(NatTableMousePress);

  protected onKeydown(event: KeyboardEvent): void {
    keepSubHeaderControlKeys(event);
    handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  }

  protected onFocusIn(event: FocusEvent): void {
    handleCellInteractionFocusIn(event, { preventScroll: this.mousePress.isMovingFocus });
  }
}
