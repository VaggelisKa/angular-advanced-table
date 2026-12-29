export type GridStop = {
  readonly cell: HTMLTableCellElement;
  /** The column that a move up or down stays in. The cell can span others too. */
  readonly column: number;
};

type GridPlace = {
  readonly rows: readonly HTMLTableRowElement[];
  readonly row: number;
  readonly column: number;
};

const CELL = 'td[ngGridCell], th[ngGridCell]';

/** The content of a cell can have a grid of its own, with or without a table. */
export const ownCell = (table: HTMLTableElement, target: EventTarget | null): HTMLTableCellElement | null => {
  let cell = target instanceof Element ? target.closest<HTMLTableCellElement>(CELL) : null;

  while (cell && cell.closest('table') !== table) cell = cell.parentElement?.closest<HTMLTableCellElement>(CELL) ?? null;

  return cell;
};

/** Header rows first. Leaves out the rows that only take up space. */
export const gridRows = (table: HTMLTableElement): HTMLTableRowElement[] =>
  Array.from(table.rows).filter((row) => row.hasAttribute('ngGridRow') && row.cells.length > 0);

/** The columns up to the end of the cell. */
const endOf = (cell: Element | null): number =>
  cell ? endOf(cell.previousElementSibling) + (cell as HTMLTableCellElement).colSpan : 0;

export const columnOf = (cell: Element): number => endOf(cell.previousElementSibling);

export const stopAt = (row: HTMLTableRowElement | undefined, column: number): GridStop | null => {
  let left = column;

  for (const cell of row?.cells ?? []) {
    // Virtual scrolling leaves gaps, which take no focus.
    if (left < cell.colSpan) return left < 0 || !cell.hasAttribute('ngGridCell') ? null : { cell, column };

    left -= cell.colSpan;
  }

  return null;
};

export const lastStop = (row: HTMLTableRowElement): GridStop | null => stopAt(row, endOf(row.lastElementChild) - 1);

const stopBeside = (row: HTMLTableRowElement, column: number, isForward: boolean): GridStop | null => {
  const cell = stopAt(row, column)?.cell ?? null;

  return stopAt(row, isForward ? endOf(cell) : endOf(cell?.previousElementSibling ?? null) - 1);
};

const resolveMove = (key: string, place: GridPlace, isRtl: boolean): GridStop | null | undefined => {
  const row = place.rows[place.row];

  switch (key) {
    case 'ArrowUp':
      return stopAt(place.rows[place.row - 1], place.column);
    case 'ArrowDown':
      return stopAt(place.rows[place.row + 1], place.column);
    case 'ArrowLeft':
      return stopBeside(row, place.column, isRtl);
    case 'ArrowRight':
      return stopBeside(row, place.column, !isRtl);
    case 'Home':
      return stopAt(row, 0);
    case 'End':
      return lastStop(row);
    default:
      return undefined;
  }
};

/** `null` stays on the cell. `undefined` leaves the key to others. Autofill sends a `keydown` without `key`. */
export const resolveGridKey = (
  { key = '', ctrlKey, repeat }: Partial<KeyboardEvent>,
  place: GridPlace,
  isRtl: boolean
): GridStop | null | undefined => {
  if (key.startsWith('Arrow') ? ctrlKey : repeat) return undefined;

  const row = key === 'Home' ? 0 : place.rows.length - 1;

  return resolveMove(key, ctrlKey ? { ...place, row } : place, isRtl);
};
