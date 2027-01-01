import type { ViewContainerRef } from '@angular/core';

type PlacedCell = { readonly element?: HTMLElement };

/**
 * Moves elements, not views: Angular plays the leave animations inside a view that moves and then
 * removes its element. Moving an element blurs a control in it, so a cell that keeps its place
 * stays put.
 */
export const placeCells = (end: ChildNode, previous: readonly PlacedCell[], cells: readonly PlacedCell[]): void => {
  const rest = new Set<ChildNode>(previous.flatMap(({ element }) => element ?? []));

  for (const { element } of cells) {
    if (!element) continue;

    const [next = end, second] = rest;

    // The cell in this place moved back. Take it out instead of moving every cell after it.
    if (second === element) rest.delete(next);
    else if (next !== element) next.before(element);

    rest.delete(element);
  }
};

/** Angular does not know the places of copied cells. */
export const placeCell = (container: ViewContainerRef, cells: readonly PlacedCell[], index: number): void => {
  const end = container.element.nativeElement as Node;
  // `null` while Angular draws the cells to copy.
  const row = end.parentElement;
  const element = cells[index].element as Element;
  const next = index ? cells[index - 1].element?.nextElementSibling : row?.firstElementChild;

  if (next !== element) row?.insertBefore(element, next ?? end);
};
