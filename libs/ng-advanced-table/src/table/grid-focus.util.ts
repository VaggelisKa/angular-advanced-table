import { focusedElement } from '../utils/shadow-focus.util';

export const hasModifier = (event: KeyboardEvent | MouseEvent): boolean => event.shiftKey || event.altKey || event.metaKey;

export const setActive = (cell: HTMLTableCellElement | null, isActive: boolean): void => {
  if (!cell) return;

  cell.tabIndex = isActive ? 0 : -1;

  if (isActive) cell.dataset['active'] = 'true';
  else delete cell.dataset['active'];
};

/** Nothing on the page has it, or only the table itself, which does while it has no cells. */
export const hasNoFocus = (table: HTMLTableElement): boolean => {
  const { activeElement, body } = table.ownerDocument;

  return !activeElement || activeElement === body || focusedElement(table) === table;
};
