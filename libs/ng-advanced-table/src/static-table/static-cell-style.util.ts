import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { TableColumnRenderState } from '../common/column-render.type';

// A fixed colgroup already sets the column width, so only independent bounds, sticky insets,
// heights and line clamps need cell styles.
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

/** Pinned offsets in CSS, as a sum without `calc()`. Apps can read the states, whose offsets are numbers. */
export const cssOffsets = new WeakMap<TableColumnRenderState, string>();

export const pinnedInset = (state: TableColumnRenderState | undefined, side: 'left' | 'right'): string | null => {
  if (state?.[side] == null) return null;

  const css = cssOffsets.get(state);

  return css ? `calc(${css})` : `${state[side]}px`;
};

const cellStyles = new WeakMap<TableColumnRenderState, CellStyle>();

/**
 * Every cell of a column shares one object, which keeps its identity until the state of the column
 * changes.
 */
export const cellStyle = (state: TableColumnRenderState): CellStyle | null => {
  const known = cellStyles.get(state);

  if (known) return known;

  const { cellMaxLines, cellHeight, width, minWidth, maxWidth } = state;
  const styles = {
    '--nat-table-cell-max-lines': cellMaxLines === DEFAULT_CELL_MAX_LINES ? null : cellMaxLines?.toString(),
    height: cellHeight,
    'inset-inline-start': pinnedInset(state, 'left'),
    'inset-inline-end': pinnedInset(state, 'right'),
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

export const renderedCellClasses = (state: TableColumnRenderState, columnSized: boolean): string =>
  `${state.cellClassMap} rendered-cell${columnSized && !state.rowHeader ? ' is-column-sized' : ''}`;

/** `setProperty` ignores a value with this suffix, and a column can have it in its `cellHeight`. */
const IMPORTANT = '!important';

type StyledField = { readonly style: CellStyle | null; readonly state: Pick<TableColumnRenderState, 'rowActivationAttribute'> };

export type StyledFields = ReadonlyMap<string, StyledField>;

/**
 * The table does this itself: a directive or four more bindings on every cell cost time and memory
 * in large tables.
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

export const styleCells = (anchor: Node, fields: StyledFields, shown?: StyledFields): void => {
  let cell = anchor.parentElement?.firstElementChild;

  for (const [id, field] of fields) {
    if (!cell) return;

    const old = shown?.get(id)?.style;

    // A new cell has no styles yet, even when its column was there before.
    styleCell(cell as HTMLElement, field, old && (cell as HTMLElement).style.length ? old : null);
    cell = cell.nextElementSibling;
  }
};
