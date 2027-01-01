/** Only the grid's own header, because a cell can hold another table with the same column ids. */
export const getHeaderCells = (region: HTMLElement): HTMLTableCellElement[] =>
  Array.from(region.querySelectorAll<HTMLTableCellElement>(':scope > table > thead > tr > th[data-column-id]'));
