import type { ViewContainerRef, ViewRef } from '@angular/core';

type CellField = { readonly id: string; readonly state: { readonly rowHeader: boolean } };

/**
 * Finds the cell of each field. A row header is another element, so it needs its
 * own cell. Each cell is used once, even if two column definitions share an id.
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
 * Moves a view to its index, once the views before it are in place. Returns
 * whether it moved. Detaching a view blurs a control in it, so a view that keeps
 * its place stays put.
 */
export const placeView = (container: ViewContainerRef, view: ViewRef, index: number): boolean => {
  // The cell in this place moved back. Take it out instead of moving every cell after it.
  if (container.get(index + 1) === view) container.detach(index);

  if (container.get(index) === view) return false;

  container.insert(view, index);

  return true;
};
