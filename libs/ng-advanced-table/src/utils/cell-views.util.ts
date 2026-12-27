import { isPlatformServer } from '@angular/common';
import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';
import { PLATFORM_ID } from '@angular/core';

type CellField = { readonly id: string; readonly state: { readonly rowHeader: boolean } };

type ViewCell = { readonly view?: EmbeddedViewRef<unknown> };

const viewsOf = (cells: readonly ViewCell[]): EmbeddedViewRef<unknown>[] => cells.flatMap(({ view }) => view ?? []);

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
export const placeCells = (container: ViewContainerRef, previous: readonly ViewCell[], cells: readonly ViewCell[]): void => {
  const views = viewsOf(cells);
  const kept = new Set(views);
  const order = viewsOf(previous).filter((view) => kept.has(view));

  if (views.every((view, index) => view === order[index])) return;

  // Hydration reads the cells in the order of their views. The server plays no animations.
  if (isPlatformServer(container.injector.get(PLATFORM_ID))) {
    for (const view of views) container.insert(view);

    return;
  }

  const end = container.element.nativeElement as Node;

  for (const [index, view] of views.entries()) {
    // The cell in this place moved back. Take it out instead of moving every cell after it.
    if (order[index + 1] === view) order.splice(index, 1);

    if (order[index] === view) continue;

    const from = order.indexOf(view);

    if (from !== -1) order.splice(from, 1);

    end.parentNode?.insertBefore(view.rootNodes[0] as Node, (order.at(index)?.rootNodes[0] as Node | undefined) ?? end);
    order.splice(index, 0, view);
  }
};

/** The index that puts a new view in its place, for a cell that only follows cells with a view. */
export const newViewIndex = (container: ViewContainerRef, cells: readonly ViewCell[], index: number): number => {
  if (container.length === index) return index;

  const next = cells.find(({ view }, place) => place > index && view)?.view;

  return next ? container.indexOf(next) : container.length;
};
