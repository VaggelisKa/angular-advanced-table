import { ElementRef, Injectable, NgZone, inject } from '@angular/core';

/**
 * Tells focus that a mouse press causes from keyboard and script focus.
 *
 * Scrolling on press moves the pressed control away from the pointer, so the
 * release lands on something else and the browser never fires the control's
 * click. Taps are covered too: browsers send them as mouse events.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-renderer listener, provided by NatGrid and NatList.
@Injectable()
export class NatTableMousePress {
  /** True from a `mousedown` until the browser has moved focus for it. */
  public isMovingFocus = false;

  public constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    // Capture: a cell's content can stop the event from bubbling.
    inject(NgZone).runOutsideAngular(() => host.addEventListener('mousedown', this.onMouseDown, true));
  }

  private readonly onMouseDown = (): void => {
    this.isMovingFocus = true;
    // Focus moves in the same task as the event, after every listener has run.
    setTimeout(() => {
      this.isMovingFocus = false;
    });
  };
}
