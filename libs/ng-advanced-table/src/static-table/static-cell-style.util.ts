import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { TableColumnRenderState } from '../common/column-render.type';

// A fixed colgroup already sets the column width. Style cells only for
// independent bounds, sticky insets, heights and explicit line clamps. Without
// a colgroup, the cells also carry the width of their column.
export const needsCellStyle = (
  state: TableColumnRenderState,
  hasColgroup: boolean,
  meta?: { readonly cellMaxLines?: number }
): boolean =>
  !hasColgroup ||
  state.pinnedLeft ||
  state.pinnedRight ||
  state.width !== state.minWidth ||
  state.width !== state.maxWidth ||
  state.cellHeight !== null ||
  (meta?.cellMaxLines !== undefined && state.cellMaxLines !== null);

export type CellStyle = Readonly<Record<string, string>>;

const cellStyles = new WeakMap<TableColumnRenderState, CellStyle>();

/**
 * The styles that `NatTableBodyCellLayout` binds, for a cell that only shows
 * text. Leaves out what is unset, and the default line clamp, which such cells
 * get from their class. Every cell of a column shares one object, which stays
 * the same until the state of the column changes, or `null` when nothing is set.
 */
export const cellStyle = (state: TableColumnRenderState): CellStyle | null => {
  const known = cellStyles.get(state);

  if (known) return known;

  const { cellMaxLines, cellHeight, left, right, width, minWidth, maxWidth } = state;
  const styles = {
    '--nat-table-cell-max-lines': cellMaxLines === DEFAULT_CELL_MAX_LINES ? null : cellMaxLines?.toString(),
    height: cellHeight,
    'inset-inline-start': left === null ? null : `${left}px`,
    'inset-inline-end': right === null ? null : `${right}px`,
    width,
    'min-width': minWidth,
    'max-width': maxWidth
  };

  const entries = Object.entries(styles).filter((entry): entry is [string, string] => entry[1] != null);

  if (!entries.length) return null;

  const style = Object.fromEntries(entries);

  cellStyles.set(state, style);

  return style;
};

/** `is-column-sized` has no styles here. It stays for apps that select it. */
export const renderedCellClasses = (state: TableColumnRenderState, columnSized: boolean): string =>
  `${state.cellClassMap} rendered-cell${columnSized && !state.rowHeader ? ' is-column-sized' : ''}`;

/** `setProperty` ignores a value with this suffix, and a column can have it in its `cellHeight`. */
const IMPORTANT = '!important';

/** What only some columns need on their cells. */
type StyledField = { readonly style: CellStyle | null; readonly state: Pick<TableColumnRenderState, 'rowActivationAttribute'> };

/** The text columns of a row by id, in order. */
export type StyledFields = ReadonlyMap<string, StyledField>;

/**
 * Sets the styles and the activation attribute of one body cell, and removes
 * the styles in `shown`. The table does this itself, because a directive or
 * four more bindings on every cell cost time and memory in large tables.
 */
export const styleCell = (cell: HTMLElement, { style, state }: StyledField, shown?: CellStyle | null): void => {
  if (style !== shown) {
    for (const name in shown) cell.style.removeProperty(name);

    for (const name in style) {
      const value = style[name];
      const isImportant = value.endsWith(IMPORTANT);

      cell.style.setProperty(name, isImportant ? value.slice(0, -IMPORTANT.length) : value, isImportant ? 'important' : '');
    }

    if (shown && !cell.style.length) cell.removeAttribute('style');
  }

  if (state.rowActivationAttribute) cell.setAttribute('data-nat-row-activation', state.rowActivationAttribute);
  else cell.removeAttribute('data-nat-row-activation');
};

/** Styles the text cells of the row around `anchor`, which last got the styles of `shown`. */
export const styleCells = (anchor: Node, fields: StyledFields, shown?: StyledFields): void => {
  let cell = anchor.parentElement?.firstElementChild;

  for (const [id, field] of fields) {
    // Rows are only styled once their cells exist. Missing one must not break the table.
    if (!cell) return;

    const old = shown?.get(id)?.style;

    // A new cell has no styles yet, even when its column was there before.
    styleCell(cell as HTMLElement, field, old && (cell as HTMLElement).style.length ? old : null);
    cell = cell.nextElementSibling;
  }
};
