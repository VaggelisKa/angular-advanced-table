import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';

type ViewCell = { readonly element?: Element; readonly view?: EmbeddedViewRef<unknown> };

/**
 * Moves elements, not views: Angular plays the leave animations inside a view that moves and then
 * removes its element. Moving an element blurs a control in it, so a cell that keeps its place
 * stays put.
 */
export const placeCells = (
  container: ViewContainerRef,
  previous: readonly ViewCell[],
  cells: readonly ViewCell[],
  isServer: boolean
): void => {
  // Hydration reads the cells in the order of their views. The server plays no animations.
  if (isServer) {
    for (const { view } of cells) if (view) container.insert(view);

    return;
  }

  const end = container.element.nativeElement as Node;
  const rest = new Set<Node>(previous.flatMap(({ element }) => element ?? []));

  for (const { element } of cells) {
    if (!element) continue;

    const [next = end, second] = rest;

    // The cell in this place moved back. Take it out instead of moving every cell after it.
    if (second === element) rest.delete(next);
    else if (next !== element) end.parentNode?.insertBefore(element, next);

    rest.delete(element);
  }
};

/** Angular does not know the places of copied cells, and adds the others at the end of the row. */
export const placeCell = (container: ViewContainerRef, cells: readonly ViewCell[], index: number): void => {
  const end = container.element.nativeElement as Node;
  // `null` while Angular draws the cells to copy.
  const row = end.parentElement;
  const element = cells[index].element as Element;
  const next = index ? cells[index - 1].element?.nextElementSibling : row?.firstElementChild;

  if (next !== element) row?.insertBefore(element, next ?? end);
};
