import { ElementRef, Injectable, NgZone, inject } from '@angular/core';

import { NatTableService } from '../domain-logic/table.service';
import { NAT_TABLE_HOST_SELECTOR } from './cell-interaction.const';
import { handleCellInteractionKeydown, isNatTableClosedPopupButton } from './utils/cell-interaction.util';

/**
 * Lets the exit key leave a menu button whose menu is closed.
 *
 * Menu triggers such as `ngMenuTrigger` stop Escape from bubbling even when they
 * have nothing to close, so the cell never sees it.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-renderer listener, provided by NatGrid and NatList.
@Injectable()
export class NatTableClosedPopupExit {
  private readonly natTableService = inject(NatTableService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  public constructor() {
    inject(NgZone).runOutsideAngular(() => this.host.addEventListener('keydown', this.onKeydownCapture, true));
  }

  private readonly onKeydownCapture = (event: KeyboardEvent): void => {
    const { target } = event;

    if (!this.natTableService.keyboard().cellInteraction.exit(event) || !isNatTableClosedPopupButton(target)) return;

    // A grid nested in a cell has its own keybindings.
    if (target.closest(NAT_TABLE_HOST_SELECTOR) !== this.host) return;

    // Added last, so it runs after the button's own listeners and leaves alone a key that they used.
    target.addEventListener('keydown', this.onButtonKeydown, { once: true });
  };

  private readonly onButtonKeydown = (event: KeyboardEvent): void => {
    handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  };
}
