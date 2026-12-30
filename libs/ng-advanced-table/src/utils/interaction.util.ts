import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import type { OutputEmitterRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTone } from '../common/column-meta.type';
import { ROW_ACTIVATE_INTERACTIVE_SELECTOR, ROW_ACTIVATE_OPT_OUT_SELECTOR } from '../common/interaction.const';
import type { NatTableRowActivateEvent } from '../common/row.type';
import type { CellContext, Column, Header, Row } from '../common/table-features.type';
import { isSpaceShortcutKey } from '../hotkey-a11y/utils/shortcut-parsing.util';

const RESIZE_KEYS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

export const isResizeKey = (event: KeyboardEvent): boolean => RESIZE_KEYS.has(event.key);

/** The column's own `enableResizing` wins over the surface. */
export const isColumnResizable = <TData extends RowData>(column: Column<TData, unknown>, surfaceEnabled: boolean): boolean =>
  column.columnDef.enableResizing ?? surfaceEnabled;

/** The column's own `meta.reorderable` wins over the surface. */
export const isColumnReorderable = <TData extends RowData>(column: Column<TData, unknown>, surfaceEnabled: boolean): boolean =>
  column.columnDef.meta?.reorderable ?? surfaceEnabled;

export const canResizeColumn = <TData extends RowData>(header: Header<TData, unknown>, surfaceEnabled: boolean): boolean =>
  !header.isPlaceholder && isColumnResizable(header.column, surfaceEnabled);

export const getCellTone = <TData extends RowData>(
  column: Column<TData, unknown>,
  context: CellContext<TData, unknown>
): NatTableCellTone | null => column.columnDef.meta?.cellTone?.(context) ?? null;

/** Falls back to the source row slot. */
export const resolveDraggedColumnId = (event: CdkDragDrop<string[]>, rowColumnIds: readonly string[]): string | null => {
  const draggedColumnId: unknown = event.item.data;

  if (typeof draggedColumnId === 'string' && rowColumnIds.includes(draggedColumnId)) {
    return draggedColumnId;
  }

  return rowColumnIds[event.previousIndex] ?? null;
};

export const originatesFromInteractiveDescendant = (event: Event): boolean => {
  const target = event.target;
  const currentTarget = event.currentTarget;

  if (!(target instanceof Element) || !(currentTarget instanceof Element)) {
    return false;
  }

  const guarded = target.closest(`${ROW_ACTIVATE_INTERACTIVE_SELECTOR}, ${ROW_ACTIVATE_OPT_OUT_SELECTOR}`);

  if (!guarded) {
    return false;
  }

  return guarded !== currentTarget && currentTarget.contains(guarded);
};

export const activateRow = <TData extends RowData>(
  event: KeyboardEvent | MouseEvent,
  row: Row<TData>,
  output: OutputEmitterRef<NatTableRowActivateEvent<TData>>
): void => {
  if (event.defaultPrevented || originatesFromInteractiveDescendant(event)) return;

  if ('key' in event && isSpaceShortcutKey(event.key)) event.preventDefault();

  const id = String(row.id);
  // A test of the app can pass an event without an element.
  const element = event.currentTarget as Partial<HTMLElement> | null;

  // An error of the app can end an update before the row shows its new record.
  if ((element?.dataset?.['rowId'] ?? id) === id) output.emit({ rowData: row.original, row, originalEvent: event });
};

/**
 * Flushes styles before it restores the transitions, so that the changes `render` makes apply
 * without animating.
 */
export const renderWithoutTransitions = (elements: Iterable<HTMLElement>, render: () => void): void => {
  const targets = Array.from(elements);

  for (const element of targets) element.style.transition = 'none';

  try {
    render();
  } finally {
    for (const element of targets) {
      // Reading layout flushes styles while transitions are still off.
      void element.offsetWidth;
      element.style.transition = '';
    }
  }
};

const PINNED_LEFT_CLASS = 'is-pinned-left';
const PINNED_RIGHT_CLASS = 'is-pinned-right';

export const isPinnedCell = (cell: Element): boolean =>
  cell.classList.contains(PINNED_LEFT_CLASS) || cell.classList.contains(PINNED_RIGHT_CLASS);

/**
 * `is-pinned-left`/`is-pinned-right` name the start/end zones, which stick to the opposite physical
 * edges in a right-to-left table.
 */
const resolveUnobscuredSpan = (scrollContainer: HTMLElement, cell: HTMLElement): { left: number; right: number } => {
  const containerRect = scrollContainer.getBoundingClientRect();
  const isRtl = getComputedStyle(cell).direction === 'rtl';
  const physicalLeftClass = isRtl ? PINNED_RIGHT_CLASS : PINNED_LEFT_CLASS;
  const physicalRightClass = isRtl ? PINNED_LEFT_CLASS : PINNED_RIGHT_CLASS;
  let left = containerRect.left;
  let right = containerRect.right;

  for (const sibling of Array.from(cell.parentElement?.children ?? [])) {
    if (sibling === cell || !(sibling instanceof HTMLElement)) {
      continue;
    }

    if (sibling.classList.contains(physicalLeftClass)) {
      left = Math.max(left, sibling.getBoundingClientRect().right);
    } else if (sibling.classList.contains(physicalRightClass)) {
      right = Math.min(right, sibling.getBoundingClientRect().left);
    }
  }

  return { left, right };
};

/** A pinned cell only has to clear the region edges. */
export const scrollElementHorizontallyIntoView = (scrollContainer: HTMLElement, element: HTMLElement): void => {
  const span = isPinnedCell(element) ? scrollContainer.getBoundingClientRect() : resolveUnobscuredSpan(scrollContainer, element);
  const elementRect = element.getBoundingClientRect();

  if (span.right <= span.left) {
    return;
  }

  if (elementRect.left < span.left) {
    scrollContainer.scrollLeft -= span.left - elementRect.left;

    return;
  }

  if (elementRect.right > span.right) {
    scrollContainer.scrollLeft += elementRect.right - span.right;
  }
};

/**
 * The browser's own focus scroll only brings a cell just inside the region box, which can leave it
 * under a pinned column. Pinned cells and cells already fully visible are left alone, so that arrow
 * navigation across the visible span never jumps.
 */
export const scrollCellIntoUnobscuredView = (scrollContainer: HTMLElement, cell: HTMLElement): void => {
  if (isPinnedCell(cell)) {
    return;
  }

  const span = resolveUnobscuredSpan(scrollContainer, cell);
  const cellRect = cell.getBoundingClientRect();
  const isFullyVisible = cellRect.left >= span.left && cellRect.right <= span.right;

  if (span.right <= span.left || isFullyVisible) {
    return;
  }

  scrollContainer.scrollLeft += (cellRect.left + cellRect.right) / 2 - (span.left + span.right) / 2;
};

/**
 * The list raises labels and focusable elements above its stretched activator, so a click on them
 * belongs to the control, not the row.
 */
export const originatesFromRaisedControl = (event: Event): boolean => {
  const target = event.target;
  const currentTarget = event.currentTarget;

  if (!(target instanceof Element) || !(currentTarget instanceof Element)) {
    return false;
  }

  const raised = target.closest('label, [tabindex]');

  return raised !== null && raised !== currentTarget && currentTarget.contains(raised);
};
