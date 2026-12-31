import type { RowData, SortingState } from '@tanstack/angular-table';

import type { ColumnRenderStateContext, TableColumnRenderState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { cssOffsets } from '../static-table/static-cell-style.util';
import { readColumnEntry } from './column-def.util';
import { readRenderMeta } from './column-render-meta.util';
import { buildColumnWidths } from './column-render-width.util';

type ColumnPinnedEdges = Pick<
  TableColumnRenderState,
  'pinnedLeft' | 'pinnedRight' | 'hasPinnedEdgeLeft' | 'hasPinnedEdgeRight' | 'left' | 'right'
>;

const buildPinnedEdges = <TData extends RowData>(
  { id }: Column<TData, unknown>,
  { leftOffsets, rightOffsets }: ColumnRenderStateContext
): ColumnPinnedEdges => ({
  pinnedLeft: leftOffsets.has(id),
  pinnedRight: rightOffsets.has(id),
  hasPinnedEdgeLeft: [...leftOffsets.keys()].at(-1) === id,
  hasPinnedEdgeRight: [...rightOffsets.keys()].at(-1) === id,
  left: leftOffsets.get(id) ?? null,
  right: rightOffsets.get(id) ?? null
});

const resolveAriaSort = (sorting: SortingState, id: string): TableColumnRenderState['ariaSort'] => {
  const primary = sorting.at(0);

  if (primary?.id !== id) return null;

  return primary.desc ? 'descending' : 'ascending';
};

const buildClassMap = (
  name: string,
  edges: ColumnPinnedEdges,
  flags: Pick<TableColumnRenderState, 'alignEnd' | 'rowHeader' | 'cellMaxLines'>,
  isConstrained: boolean
): string => {
  const classes: Record<string, boolean> = {
    [name]: true,
    'data-row-header': flags.rowHeader,
    'has-pinned-edge-left': edges.hasPinnedEdgeLeft,
    'has-pinned-edge-right': edges.hasPinnedEdgeRight,
    'is-align-end': flags.alignEnd,
    'is-cell-clamped': flags.cellMaxLines !== null,
    'is-one-line': flags.cellMaxLines === 1,
    'is-pinned-left': edges.pinnedLeft,
    'is-pinned-right': edges.pinnedRight,
    'is-width-constrained': isConstrained
  };

  return Object.keys(classes)
    .filter((key) => classes[key])
    .join(' ');
};

const hasSameValues = <T extends object>(known: T, values: Partial<T>): boolean => {
  for (const name in values) {
    if (known[name] !== values[name]) return false;
  }

  return true;
};

export const buildColumnRenderState = <TData extends RowData>(
  column: Column<TData, unknown>,
  context: ColumnRenderStateContext,
  sameSizeAndDefinition?: TableColumnRenderState
): TableColumnRenderState => {
  const { state, userColumnSizing, widths } = context;
  const { id } = column;
  const resizedWidth = readColumnEntry(state.columnSizing, id);
  const { width, minWidth, maxWidth } = sameSizeAndDefinition ?? buildColumnWidths(column, userColumnSizing[id], resizedWidth, widths);
  const edges = buildPinnedEdges(column, context);
  const cssOffset = context.cssOffsets?.get(id);
  const meta = readRenderMeta(column, resizedWidth !== undefined ? width : null);
  const ariaSort = resolveAriaSort(state.sorting, id);

  if (
    sameSizeAndDefinition &&
    cssOffsets.get(sameSizeAndDefinition) === cssOffset &&
    hasSameValues(sameSizeAndDefinition, { ...meta, ...edges, ariaSort })
  ) {
    return sameSizeAndDefinition;
  }

  const constrainedWidth = width !== null || maxWidth !== null;
  const headerConstrainedWidth = meta.headerWidth !== null || meta.headerMaxWidth !== null;
  const result = {
    ...meta,
    constrainedWidth,
    headerConstrainedWidth,
    ...edges,
    width,
    minWidth,
    maxWidth,
    ariaSort,
    headerClassMap: buildClassMap('header-cell', edges, { ...meta, rowHeader: false, cellMaxLines: null }, headerConstrainedWidth),
    cellClassMap: buildClassMap('data-cell', edges, meta, constrainedWidth)
  };

  if (cssOffset) cssOffsets.set(result, cssOffset);

  return result;
};
