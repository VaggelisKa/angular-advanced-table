import type { Signal } from '@angular/core';

export type NatToolbarItemPosition = 'start' | 'center' | 'end';

/**
 * - `'roving'` (default): one Tab stop for the whole toolbar, and arrow keys move between
 *   registered `natToolbarItem`/`NatToolbarGroup` widgets.
 * - `'none'`: every projected control keeps its native Tab stop and arrow keys. Use this when the
 *   projected controls are sealed (e.g. custom elements with a closed shadow root) and cannot join
 *   the roving pattern.
 */
export type NatToolbarFocusManagement = 'roving' | 'none';

export type NatToolbarItemRef = {
  readonly id: string;
  readonly element: HTMLElement;
  /** Defaults to `'start'`. */
  readonly position: Signal<NatToolbarItemPosition>;
  focus(): void;
};
