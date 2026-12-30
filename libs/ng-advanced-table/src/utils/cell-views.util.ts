import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';

type CellField = { readonly id: string; readonly state: { readonly rowHeader: boolean } };

type ViewCell = { readonly element?: Element; readonly view?: EmbeddedViewRef<unknown> };

const elementsOf = (cells: readonly ViewCell[]): Node[] => cells.flatMap(({ element }) => element ?? []);

/**
 * A row header is another element, so it needs its own cell. Each cell is used once, even if two
 * column definitions share an id.
 */
export const matchCells = <TField extends CellField, TCell extends { readonly field: TField }>(
  fields: readonly TField[],
  cells: readonly TCell[],
  create: (field: TField) => TCell
): { readonly cells: TCell[]; readonly unused: ReadonlySet<TCell> } => {
  const unused = new Set(cells);
  const matched = fields.map((field) => {
    for (const cell of unused) {
      if (cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader) {
        unused.delete(cell);

        return cell;
      }
    }

    return create(field);
  });

  return { cells: matched, unused };
};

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
  const elements = elementsOf(cells);
  const kept = new Set(elements);
  const order = elementsOf(previous).filter((element) => kept.has(element));

  if (elements.every((element, index) => element === order[index])) return;

  // Hydration reads the cells in the order of their views. The server plays no animations.
  if (isServer) {
    for (const { view } of cells) if (view) container.insert(view);

    return;
  }

  const end = container.element.nativeElement as Node;

  for (const [index, element] of elements.entries()) {
    // The cell in this place moved back. Take it out instead of moving every cell after it.
    if (order[index + 1] === element) order.splice(index, 1);

    if (order[index] === element) continue;

    const from = order.indexOf(element);

    if (from !== -1) order.splice(from, 1);

    end.parentNode?.insertBefore(element, order.at(index) ?? end);
    order.splice(index, 0, element);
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
