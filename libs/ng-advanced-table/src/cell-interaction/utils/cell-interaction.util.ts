/**
 * ARIA grid cell-interaction keyboard model (APG "Editing and Navigating Inside a Cell").
 * `flexRender` renders the controls in separate views, so the `GridCell` content query of
 * `@angular/aria` never registers them.
 *
 * Per APG "Whether to Focus on a Cell or an Element Inside It", a cell whose entire content is one
 * control that does not consume arrow keys delegates focus straight to it. Any other cell uses
 * Enter to go in, Tab to move between its controls and Escape to return.
 */

import { ROW_ACTIVATE_INTERACTIVE_SELECTOR } from '../../common/interaction.const';
import type { NatTableKeyboard } from '../../hotkey-a11y/common/keybindings.type';
import { DELEGATED_CONTROL_SELECTOR, NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE } from '../cell-interaction.const';

const GRID_CELL_SELECTOR = '[role="gridcell"], [role="columnheader"], [role="rowheader"]';

/** A role counts on any element, such as a combobox button. */
const ARROW_CONTROL_SELECTOR =
  'select, textarea, [contenteditable]:not([contenteditable="false"]), ' +
  'input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"]), ' +
  '[role="combobox"], [role="listbox"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], ' +
  '[role="searchbox"], [role="slider"], [role="spinbutton"], [role="tab"], [role="textbox"], [role="treeitem"]';

const ARROW_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const ROW_EDGE_KEYS: ReadonlySet<string> = new Set(['Home', 'End']);

const movesGridFocus = (event: KeyboardEvent): boolean =>
  !event.altKey &&
  !event.metaKey &&
  !event.shiftKey &&
  (ROW_EDGE_KEYS.has(event.key) || (ARROW_KEYS.has(event.key) && !event.ctrlKey));

const focusAndConsume = (event: KeyboardEvent, control: HTMLElement): true => {
  event.preventDefault();
  event.stopPropagation();
  control.focus();

  return true;
};

/**
 * `tabindex="-1"` on a grid-cell widget comes from the roving model of `@angular/aria`, not from an
 * author opting it out. CSS-only visibility is not checked: jsdom reports no layout, and hidden
 * columns leave the DOM entirely.
 */
const isReachableControl = (element: HTMLElement): boolean =>
  !element.hasAttribute('disabled') &&
  (element.tabIndex >= 0 ||
    element.hasAttribute('ngGridCellWidget') ||
    element.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)) &&
  !element.closest('[hidden], [inert], [aria-hidden="true"]');

/** Controls inside a menu attached within the cell are the menu's own. */
const cellInteractiveControls = (cell: HTMLElement): HTMLElement[] =>
  Array.from(cell.querySelectorAll<HTMLElement>(ROW_ACTIVATE_INTERACTIVE_SELECTOR)).filter(
    (control) => isReachableControl(control) && !control.closest('[role="menu"], [role="menubar"]')
  );

const hasContentOutsideControl = (cell: HTMLElement, control: HTMLElement): boolean => {
  const walker = cell.ownerDocument.createTreeWalker(cell, NodeFilter.SHOW_TEXT);

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || control.contains(node)) continue;

    // Content hidden from assistive technology does not block delegation.
    if (node.parentElement?.closest('[hidden], [inert], [aria-hidden="true"]')) continue;

    return true;
  }

  return false;
};

/**
 * Screen readers would skip text outside the control when focus lands on the control directly, so
 * other perceivable content rules it out.
 */
const delegatedCellControl = (cell: HTMLElement): HTMLElement | null => {
  const controls = cellInteractiveControls(cell);

  if (controls.length !== 1) return null;

  const [control] = controls;

  if (!control.matches(DELEGATED_CONTROL_SELECTOR) || control.matches(ARROW_CONTROL_SELECTOR)) return null;

  return hasContentOutsideControl(cell, control) ? null : control;
};

export const isNatTableDelegatedCellControl = (cell: HTMLElement, target: HTMLElement): boolean =>
  delegatedCellControl(cell) === target;

/** A menu item that opens a submenu is not one: the exit key there belongs to the menu around it. */
export const isNatTablePopupButton = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLElement &&
  target.matches('[aria-haspopup][aria-expanded]') &&
  target.matches(DELEGATED_CONTROL_SELECTOR) &&
  !target.closest('[role="menu"], [role="menubar"]');

export const isNatTableClosedPopupButton = (button: HTMLElement): boolean => button.getAttribute('aria-expanded') === 'false';

const enterFirstCellControl = (event: KeyboardEvent, cell: HTMLElement, target: HTMLElement): boolean => {
  // Enter on a control keeps its native behavior.
  if (target !== cell) return false;

  const firstControl = cellInteractiveControls(cell).at(0);

  if (!firstControl) return false;

  return focusAndConsume(event, firstControl);
};

const escapeBackToCell = (event: KeyboardEvent, cell: HTMLElement, target: HTMLElement): boolean => {
  if (target === cell) return false;

  // A delegated control is the cell's focus stop: refocusing the cell would bounce focus back
  // through the focusin redirect.
  if (delegatedCellControl(cell) === target) return false;

  return focusAndConsume(event, cell);
};

const tabBetweenCellControls = (
  event: KeyboardEvent,
  cell: HTMLElement,
  target: HTMLElement,
  cellInteraction: NatTableKeyboard['cellInteraction']
): boolean => {
  // Tab on the cell itself is not intercepted so focus can leave the grid; Enter is the entry point.
  if (target === cell) return false;

  const controls = cellInteractiveControls(cell);
  const index = controls.indexOf(target);

  if (index === -1) return false;

  const isPrev = cellInteraction.previous(event);
  const nextIndex = index + (isPrev ? -1 : 1);

  // Past the first/last control, Tab leaves the grid. `.at(-1)` would wrap to the last control.
  if (nextIndex < 0 || nextIndex >= controls.length) return false;

  return focusAndConsume(event, controls[nextIndex]);
};

const routeCellKeydown = (
  event: KeyboardEvent,
  cell: HTMLElement,
  target: HTMLElement,
  cellInteraction: NatTableKeyboard['cellInteraction']
): boolean => {
  if (cellInteraction.enter(event)) {
    return enterFirstCellControl(event, cell, target);
  }

  if (cellInteraction.exit(event)) {
    return escapeBackToCell(event, cell, target);
  }

  if (cellInteraction.next(event) || cellInteraction.previous(event)) {
    return tabBetweenCellControls(event, cell, target, cellInteraction);
  }

  return false;
};

/** Returns `true` when it handled the event, so that the caller skips its own behavior. */
export const handleCellInteractionKeydown = (event: KeyboardEvent, cellInteraction: NatTableKeyboard['cellInteraction']): boolean => {
  const target = event.target;

  if (!(target instanceof HTMLElement)) return false;

  const cell = target.closest<HTMLElement>(GRID_CELL_SELECTOR);

  if (!cell) return false;

  if (!event.defaultPrevented && routeCellKeydown(event, cell, target, cellInteraction)) return true;

  if (!ARROW_KEYS.has(event.key) && !ROW_EDGE_KEYS.has(event.key)) return false;

  // For a control inside a web component, `target` is the web component.
  const [control] = event.composedPath();

  if (!(control instanceof HTMLElement) || !control.matches(ARROW_CONTROL_SELECTOR)) return false;

  // `@angular/aria` would move to another cell and cancel the key, even when the control canceled
  // it itself. Other combinations go on to the app, which may use them as shortcuts.
  if (movesGridFocus(event)) event.stopPropagation();

  return true;
};

/**
 * `@angular/aria` 22.3.5 looks for the cell from the innermost target of a focus event and never
 * leaves a shadow root. Without this, its active cell stays another one, which it then focuses.
 */
export const hideShadowTargetFromGrid = (event: FocusEvent): void => {
  const { target } = event;
  const path = event.composedPath();

  if (!(target instanceof Element) || path[0] === target) return;

  const grid = target.closest('[ngGrid]');

  event.composedPath = (): EventTarget[] =>
    event.currentTarget === grid ? path.slice(path.indexOf(target)) : Event.prototype.composedPath.call(event);
};

/** Returns `true` when it redirected focus. */
export const handleCellInteractionFocusIn = (event: FocusEvent, options?: FocusOptions): boolean => {
  const target = event.target;

  if (!(target instanceof HTMLElement) || !target.matches(GRID_CELL_SELECTOR)) return false;

  // Shift+Tab walks backwards out of a delegated cell through the cell element itself, so
  // redirecting then would throw focus straight back into the control (#311).
  if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return false;

  const control = delegatedCellControl(target);

  if (!control) return false;

  control.focus(options);

  return true;
};
