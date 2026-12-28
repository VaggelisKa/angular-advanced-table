import type { RowData } from '@tanstack/angular-table';

import type { ColumnRenderStateContext, TableColumnRenderState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { readColumnEntry } from './column-def.util';
import { matchesRenderMeta, readRenderMeta } from './column-render-meta.util';
import { buildColumnWidths } from './column-render-width.util';

type ColumnSortEntry = { readonly desc: boolean };

type ColumnPinnedEdges = {
  readonly pinnedLeft: boolean;
  readonly pinnedRight: boolean;
  readonly hasPinnedEdgeLeft: boolean;
  readonly hasPinnedEdgeRight: boolean;
  readonly left: number | null;
  readonly right: number | null;
};

type ColumnRenderFlags = {
  readonly alignEnd: boolean;
  readonly isRowHeader: boolean;
  readonly cellClamped: boolean;
  readonly cellOneLine: boolean;
  readonly constrainedWidth: boolean;
  readonly headerConstrainedWidth: boolean;
};

const buildPinnedEdges = <TData extends RowData>(
  column: Column<TData, unknown>,
  context: ColumnRenderStateContext<TData>
): ColumnPinnedEdges => {
  const pinnedLeft = context.leftPinnedIds.has(column.id);
  const pinnedRight = context.rightPinnedIds.has(column.id);

  return {
    pinnedLeft,
    pinnedRight,
    hasPinnedEdgeLeft: pinnedLeft && context.leftVisibleColumns.at(-1)?.id === column.id,
    hasPinnedEdgeRight: pinnedRight && context.rightVisibleColumns.at(0)?.id === column.id,
    left: pinnedLeft ? (context.leftOffsets[column.id] ?? 0) : null,
    right: pinnedRight ? (context.rightOffsets[column.id] ?? 0) : null
  };
};

/** `null` when the column is not the primary sort. */
const findPrimarySortEntry = <TData extends RowData>(
  context: ColumnRenderStateContext<TData>,
  columnId: string
): ColumnSortEntry | null => {
  if (context.primarySortColumnId !== columnId) {
    return null;
  }

  return context.state.sorting.find((entry) => entry.id === columnId) ?? null;
};

const resolveAriaSort = (primarySortEntry: ColumnSortEntry | null): 'ascending' | 'descending' | null => {
  if (!primarySortEntry) {
    return null;
  }

  return primarySortEntry.desc ? 'descending' : 'ascending';
};

const buildClassMap = (entries: (string | false)[]): string => entries.filter(Boolean).join(' ');

const buildHeaderClassMap = (edges: ColumnPinnedEdges, flags: ColumnRenderFlags): string =>
  buildClassMap([
    'header-cell',
    edges.hasPinnedEdgeLeft && 'has-pinned-edge-left',
    edges.hasPinnedEdgeRight && 'has-pinned-edge-right',
    flags.alignEnd && 'is-align-end',
    edges.pinnedLeft && 'is-pinned-left',
    edges.pinnedRight && 'is-pinned-right',
    flags.headerConstrainedWidth && 'is-width-constrained'
  ]);

const buildCellClassMap = (edges: ColumnPinnedEdges, flags: ColumnRenderFlags): string =>
  buildClassMap([
    'data-cell',
    flags.isRowHeader && 'data-row-header',
    edges.hasPinnedEdgeLeft && 'has-pinned-edge-left',
    edges.hasPinnedEdgeRight && 'has-pinned-edge-right',
    flags.alignEnd && 'is-align-end',
    flags.cellClamped && 'is-cell-clamped',
    flags.cellOneLine && 'is-one-line',
    edges.pinnedLeft && 'is-pinned-left',
    edges.pinnedRight && 'is-pinned-right',
    flags.constrainedWidth && 'is-width-constrained'
  ]);

const matchesPositionAndSort = (
  previous: TableColumnRenderState,
  edges: ColumnPinnedEdges,
  ariaSort: TableColumnRenderState['ariaSort']
): boolean =>
  previous.ariaSort === ariaSort &&
  previous.left === edges.left &&
  previous.right === edges.right &&
  previous.hasPinnedEdgeLeft === edges.hasPinnedEdgeLeft &&
  previous.hasPinnedEdgeRight === edges.hasPinnedEdgeRight;

export const buildColumnRenderState = <TData extends RowData>(
  column: Column<TData, unknown>,
  context: ColumnRenderStateContext<TData>,
  sameSizeAndDefinition?: TableColumnRenderState
): TableColumnRenderState => {
  const { state, userColumnSizing, widths } = context;
  const resizedWidth = readColumnEntry(state.columnSizing, column.id);
  const { width, minWidth, maxWidth } =
    sameSizeAndDefinition ?? buildColumnWidths(column, userColumnSizing[column.id], resizedWidth, widths);
  const edges = buildPinnedEdges(column, context);
  const ariaSort = resolveAriaSort(findPrimarySortEntry(context, column.id));
  const meta = readRenderMeta(column, resizedWidth !== undefined ? width : null);

  if (
    sameSizeAndDefinition &&
    matchesPositionAndSort(sameSizeAndDefinition, edges, ariaSort) &&
    matchesRenderMeta(sameSizeAndDefinition, meta)
  ) {
    return sameSizeAndDefinition;
  }

  const constrainedWidth = width !== null || maxWidth !== null;
  const flags: ColumnRenderFlags = {
    alignEnd: meta.alignEnd,
    isRowHeader: meta.rowHeader,
    cellClamped: meta.cellMaxLines !== null,
    // Safari stops wrapping these cells, which would stretch a column that sizes to its content.
    cellOneLine: meta.cellMaxLines === 1 && (context.fixedLayout || constrainedWidth),
    constrainedWidth,
    headerConstrainedWidth: meta.headerWidth !== null || meta.headerMaxWidth !== null
  };

  return {
    ...meta,
    ...edges,
    width,
    minWidth,
    maxWidth,
    constrainedWidth,
    headerConstrainedWidth: flags.headerConstrainedWidth,
    ariaSort,
    headerClassMap: buildHeaderClassMap(edges, flags),
    cellClassMap: buildCellClassMap(edges, flags)
  };
};
