import { Directive, inject } from '@angular/core';

import { NatTableService } from '../domain-logic/table.service';
import { NatTableMousePress } from './mouse-press.service';
import { handleCellInteractionFocusIn, handleCellInteractionKeydown, hideShadowTarget } from './utils/cell-interaction.util';

@Directive({
  selector: '[natTableCellInteraction]',
  host: {
    '(keydown)': 'onKeydown($event)',
    '(focusin)': 'onFocusIn($event)',
    '(focusout)': 'onFocusOut($event)'
  }
})
export class NatTableCellInteraction {
  private readonly natTableService = inject(NatTableService);
  private readonly mousePress = inject(NatTableMousePress);
  protected readonly onFocusOut = hideShadowTarget;

  protected onKeydown(event: KeyboardEvent): void {
    handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  }

  protected onFocusIn(event: FocusEvent): void {
    hideShadowTarget(event);
    handleCellInteractionFocusIn(event, { preventScroll: this.mousePress.isMovingFocus });
  }
}
