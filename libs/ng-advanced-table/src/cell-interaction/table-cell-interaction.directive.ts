import { Directive, inject } from '@angular/core';

import { NatTableService } from '../domain-logic/table.service';
import { NatTableMousePress } from './mouse-press.service';
import { handleCellInteractionFocusIn, handleCellInteractionKeydown, hideShadowTargetFromGrid } from './utils/cell-interaction.util';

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
  protected readonly onFocusOut = hideShadowTargetFromGrid;

  protected onKeydown(event: KeyboardEvent): void {
    handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  }

  protected onFocusIn(event: FocusEvent): void {
    hideShadowTargetFromGrid(event);
    handleCellInteractionFocusIn(event, { preventScroll: this.mousePress.isMovingFocus });
  }
}
