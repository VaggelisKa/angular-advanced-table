import { ApplicationRef, ElementRef, Injectable, NgZone, inject } from '@angular/core';

import { NatTableService } from '../domain-logic/table.service';
import { NAT_TABLE_HOST_SELECTOR } from './cell-interaction.const';
import { handleCellInteractionKeydown, isNatTableClosedPopupButton, isNatTablePopupButton } from './utils/cell-interaction.util';

/**
 * Menu triggers such as `ngMenuTrigger` stop Escape from bubbling even when they have nothing to
 * close, so the cell never sees it.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-renderer listener, provided by NatGrid and NatList.
@Injectable()
export class NatTableClosedPopupExit {
  private readonly natTableService = inject(NatTableService);
  private readonly appRef = inject(ApplicationRef);
  private readonly ngZone = inject(NgZone);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  public constructor() {
    this.ngZone.runOutsideAngular(() => this.host.addEventListener('keydown', this.onKeydownCapture, true));
  }

  private readonly onKeydownCapture = (event: KeyboardEvent): void => {
    const { target } = event;

    if (!this.natTableService.keyboard().cellInteraction.exit(event) || !isNatTablePopupButton(target)) return;

    // A grid nested in a cell has its own keybindings.
    if (target.closest(NAT_TABLE_HOST_SELECTOR) !== this.host) return;

    // A menu that has just closed gives focus back before Angular updates `aria-expanded`.
    if (!isNatTableClosedPopupButton(target)) this.ngZone.run(() => this.appRef.tick());

    if (!isNatTableClosedPopupButton(target)) return;

    // Added last, so it runs after the button's own listeners and leaves alone a key that they used.
    target.addEventListener('keydown', this.onButtonKeydown, { once: true });
  };

  private readonly onButtonKeydown = (event: KeyboardEvent): void => {
    handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  };
}
