import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { TableColumnRenderState } from '../common/column-render.type';

// A fixed colgroup already sets the column width. Style cells only for
// independent bounds, sticky insets, heights and explicit line clamps. Without
// a colgroup, any column can gain a width or an inset, so every cell takes
// styles. Otherwise pinning or resizing a column would replace its cells.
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
  meta?.cellMaxLines !== undefined;

type CellStyle = Readonly<Record<string, string>>;

const cellStyles = new WeakMap<TableColumnRenderState, CellStyle>();

/**
 * The styles that `NatTableBodyCellLayout` binds, for a cell that only shows
 * text. Leaves out what is unset, and the default line clamp, which such cells
 * get from their class. Every cell of a column shares one object, which stays
 * the same until the state of the column changes.
 */
export const cellStyle = (state: TableColumnRenderState): CellStyle => {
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

  const style = Object.fromEntries(Object.entries(styles).filter((entry): entry is [string, string] => entry[1] != null));

  cellStyles.set(state, style);

  return style;
};

/** `is-column-sized` has no styles here. It stays for apps that select it. */
export const renderedCellClasses = (state: TableColumnRenderState, columnSized: boolean): string =>
  `${state.cellClassMap} rendered-cell${columnSized && !state.rowHeader ? ' is-column-sized' : ''}`;
