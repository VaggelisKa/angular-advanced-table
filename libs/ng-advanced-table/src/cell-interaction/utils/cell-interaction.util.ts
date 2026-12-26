/**
 * ARIA grid cell-interaction keyboard model (APG "Editing and Navigating Inside a Cell"):
 * Enter moves focus from a cell into its first interactive control, Tab / Shift+Tab cycle
 * through the controls of that cell only (past the first/last control Tab stays native so
 * focus can leave the grid), and Escape returns focus to the cell. The controls are rendered
 * through `flexRender` (separate views), so `@angular/aria`'s `GridCell` content query never
 * registers them; this supplies the keyboard path the grid pattern otherwise cannot.
 *
 * Per APG "Whether to Focus on a Cell or an Element Inside It" (and `@angular/aria`'s
 * single-widget mode), a cell whose entire content is one control that does not consume
 * arrow keys delegates focus straight to that control: arriving on the cell focuses the
 * control, Enter activates it natively, and Escape stays native because the control is
 * the cell's focus stop. Cells with several controls, extra content, or an
 * arrow-consuming control keep the Enter / Tab / Escape model above.
 *
 * While an arrow-consuming control has focus, it gets the arrow keys, Home, and End, and
 * the grid does not move. Escape returns to the cell, where they navigate again.
 */

import { ROW_ACTIVATE_INTERACTIVE_SELECTOR } from '../../common/interaction.const';
import type { NatTableKeyboard } from '../../hotkey-a11y/common/keybindings.type';
import { NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE } from '../cell-interaction.const';

const GRID_CELL_SELECTOR = '[role="gridcell"], [role="columnheader"], [role="rowheader"]';

/**
 * Controls that operate without arrow keys or typing, so the grid keeps arrow
 * navigation while one of them holds focus. Text-entry and arrow-driven controls
 * (inputs, selects, comboboxes, radios) stay on the Enter-to-interact model.
 * Must stay a subset of {@link ROW_ACTIVATE_INTERACTIVE_SELECTOR} — a control
 * has to be reachable before it can be delegated to.
 */
const DELEGATED_CONTROL_SELECTOR =
  'a[href], button, summary, input[type="checkbox"], input[type="button"], ' +
  'input[type="submit"], input[type="reset"], ' +
  '[role="button"], [role="link"], [role="checkbox"], [role="switch"]';

/** Controls that use the arrow keys, Home, or End themselves. A role counts on any element, such as a combobox button. */
const ARROW_CONTROL_SELECTOR =
  'select, textarea, [contenteditable]:not([contenteditable="false"]), ' +
  'input:not([type="checkbox"], [type="button"], [type="submit"], [type="reset"], [type="image"], [type="file"], [type="color"]), ' +
  '[role="combobox"], [role="listbox"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], ' +
  '[role="searchbox"], [role="slider"], [role="spinbutton"], [role="tab"], [role="textbox"], [role="treeitem"]';

const ARROW_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const ROW_EDGE_KEYS: ReadonlySet<string> = new Set(['Home', 'End']);

/** Whether the grid of `@angular/aria` moves focus on this key: an arrow key, Home, End, Control+Home, or Control+End. */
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
 * Controls the model may focus: not disabled and not hidden on the element or an
 * ancestor (`hidden`, `inert`, `aria-hidden`). Controls removed from the tab order
 * (`tabindex="-1"`) are skipped — except grid-cell widgets, whose `tabindex="-1"`
 * comes from `@angular/aria`'s roving model and not from an author opting them out
 * (flexRender keeps them unregistered, so the grid never restores their tab stop).
 * CSS-only visibility (display/clip) is not checked: jsdom reports no layout, and
 * hidden columns leave the DOM entirely.
 */
const isReachableControl = (element: HTMLElement): boolean =>
  !element.hasAttribute('disabled') &&
  (element.tabIndex >= 0 ||
    element.hasAttribute('ngGridCellWidget') ||
    element.hasAttribute(NAT_TABLE_MANAGED_CELL_WIDGET_ATTRIBUTE)) &&
  !element.closest('[hidden], [inert], [aria-hidden="true"]');

/**
 * The cell's action controls in document order — what Enter steps into and Tab
 * walks. Controls inside a menu attached within the cell are the menu's own
 * (its roving model handles them while it is open), never the cell's.
 */
const cellInteractiveControls = (cell: HTMLElement): HTMLElement[] =>
  Array.from(cell.querySelectorAll<HTMLElement>(ROW_ACTIVATE_INTERACTIVE_SELECTOR)).filter(
    (control) => isReachableControl(control) && !control.closest('[role="menu"], [role="menubar"]')
  );

/** Whether the cell renders perceivable text outside the given control. */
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
 * The control a cell delegates focus to: its only reachable control, arrow-safe,
 * with no other perceivable content in the cell (text outside the control would be
 * skipped by screen readers when focus lands on the control directly).
 */
const delegatedCellControl = (cell: HTMLElement): HTMLElement | null => {
  const controls = cellInteractiveControls(cell);

  if (controls.length !== 1) return null;

  const [control] = controls;

  if (!control.matches(DELEGATED_CONTROL_SELECTOR) || control.matches(ARROW_CONTROL_SELECTOR)) return null;

  return hasContentOutsideControl(cell, control) ? null : control;
};

/** Whether `target` is the arrow-safe control acting as this grid cell's focus stop. */
export const isNatTableDelegatedCellControl = (cell: HTMLElement, target: HTMLElement): boolean =>
  delegatedCellControl(cell) === target;

/**
 * Whether `target` is a button whose popup is closed. A menu item that opens a
 * submenu is not one: the exit key there belongs to the menu around it.
 */
export const isNatTableClosedPopupButton = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLElement &&
  target.matches('[aria-haspopup][aria-expanded="false"]') &&
  target.matches(DELEGATED_CONTROL_SELECTOR) &&
  !target.closest('[role="menu"], [role="menubar"]');

/** Enter on a focused cell steps into the cell's first control. */
const enterFirstCellControl = (event: KeyboardEvent, cell: HTMLElement, target: HTMLElement): boolean => {
  // Enter on a control keeps its native behavior.
  if (target !== cell) return false;

  // `.at(0)` is honestly typed `HTMLElement | undefined`, so a control-less cell
  // falls through to row activation.
  const firstControl = cellInteractiveControls(cell).at(0);

  if (!firstControl) return false;

  return focusAndConsume(event, firstControl);
};

/** Escape inside a control returns focus to the owning cell. */
const escapeBackToCell = (event: KeyboardEvent, cell: HTMLElement, target: HTMLElement): boolean => {
  if (target === cell) return false;

  // A delegated control is the cell's focus stop; refocusing the cell would only
  // bounce focus back through the focusin redirect, so Escape stays native.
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

  // Past the first/last control of the cell: let Tab leave the grid. An explicit
  // bounds check (the `-1` index rules out `.at()`, which would wrap to the last control).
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

/**
 * Routes a keydown on a grid cell (or a control inside one) through the
 * cell-interaction model. Returns `true` when it handled the event, so the
 * caller skips its own behavior (e.g. row activation).
 */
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

  // `@angular/aria` would move to another cell and cancel the key, so the caret or the
  // selected option could not move. It does so even when the control canceled the key itself.
  // Other combinations go on to the app, which may use them as shortcuts.
  if (movesGridFocus(event)) event.stopPropagation();

  return true;
};

/**
 * Routes a focusin on a grid cell through the single-control delegation rule:
 * when the cell's whole content is one arrow-safe control, focus moves on to
 * that control so it activates with a single Enter (APG "Whether to Focus on
 * a Cell or an Element Inside It"). Returns `true` when it redirected focus.
 */
export const handleCellInteractionFocusIn = (event: FocusEvent, options?: FocusOptions): boolean => {
  const target = event.target;

  if (!(target instanceof HTMLElement) || !target.matches(GRID_CELL_SELECTOR)) return false;

  // Delegation must only fire when focus is *arriving* at the cell. Shift+Tab
  // walks backwards out of a delegated cell through the cell element itself, so
  // redirecting then throws focus straight back into the control and the two
  // ping-pong forever — the header becomes impossible to leave backwards (#311).
  // `relatedTarget` on focusin is the element being left, so an arrival from
  // inside this cell is an exit in progress and must be allowed through.
  if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return false;

  const control = delegatedCellControl(target);

  if (!control) return false;

  control.focus(options);

  return true;
};
