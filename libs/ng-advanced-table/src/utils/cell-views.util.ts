import type { ViewContainerRef } from '@angular/core';

type PlacedCell = { readonly element?: HTMLElement };

/**
 * Moves elements, not views: Angular plays the leave animations inside a view that moves and then
 * removes its element. Moving an element blurs a control in it, so a cell that keeps its place
 * stays put. With `likeFor` it moves the same cells as `@for`, because text that someone selected
 * is lost in a cell that moves. Returns what the cells before these go in front of.
 */
export const placeCells = (
  after: ChildNode,
  previous: readonly PlacedCell[],
  cells: readonly PlacedCell[],
  likeFor = false
): ChildNode => {
  let end = after;
  const order = cells.flatMap(({ element }) => element ?? []);
  const [first = after]: ChildNode[] = order;
  const rest = new Set<ChildNode>(previous.flatMap(({ element }) => element ?? []));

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
      if (next !== element) next.before(element);

      order.shift();
      rest.delete(element);

      // The first and the last cell change places.
      if (likeFor && last === element && next === order.at(-1)) {
        rest.delete(next);
        order.pop();

        if (rest.size) end.before(next);

        end = next;
      }
    }
  }

  return first;
};

/** Angular does not know the places of copied cells, and adds the others at the end of the row. */
export const placeCell = (container: ViewContainerRef, cells: readonly PlacedCell[], index: number): void => {
  const end = container.element.nativeElement as Node;
  // `null` while Angular draws the cells to copy.
  const row = end.parentElement;
  const element = cells[index].element as Element;
  const next = index ? cells[index - 1].element?.nextElementSibling : row?.firstElementChild;

  if (next !== element) row?.insertBefore(element, next ?? end);
};
