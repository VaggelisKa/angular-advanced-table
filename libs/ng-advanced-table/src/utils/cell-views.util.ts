import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';

type ViewCell = { readonly element?: Element; readonly view?: EmbeddedViewRef<unknown> };

/**
 * Moves elements, not views: Angular plays the leave animations inside a view that moves and then
 * removes its element. Moving an element blurs a control in it, so a cell that keeps its place
 * stays put. With `likeFor` it moves the same cells as `@for`, because text that someone selected
 * is lost in a cell that moves.
 */
export const placeCells = (
  container: ViewContainerRef,
  previous: readonly ViewCell[],
  cells: readonly ViewCell[],
  isServer: boolean,
  likeFor = false
): void => {
  // Hydration reads the cells in the order of their views. The server plays no animations.
  if (isServer) {
    for (const { view } of cells) if (view) container.insert(view);

    return;
  }

  let end = container.element.nativeElement as Node;
  const order = cells.flatMap(({ element }) => element ?? []);
  const rest = new Set<Node>(previous.flatMap(({ element }) => element ?? []));

  while (order.length) {
    const [element] = order;
    const live = [...rest];
    const [next = end, second] = live;
    const last = live.at(-1);

    if (last && last === order.at(-1)) {
      end = last;
      rest.delete(last);
      order.pop();
    } else if (likeFor ? live.slice(1, -1).includes(element) : second === element) {
      // The cell in this place moved back. Take it out instead of moving every cell after it.
      rest.delete(next);
    } else {
      if (next !== element) end.parentNode?.insertBefore(element, next);

      order.shift();
      rest.delete(element);

      // The first and the last cell change places.
      if (likeFor && last === element && next === order.at(-1)) {
        rest.delete(next);
        order.pop();

        if (rest.size) end.parentNode?.insertBefore(next, end);

        end = next;
      }
    }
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
