import type { RowData } from '@tanstack/angular-table';

import { DEFAULT_CELL_MAX_LINES } from '../common/column-meta.const';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { normalizeCellMaxLines } from './column-def.util';
import { normalizeColumnLabel, resolveColumnLabel } from './column-label.util';
import { buildHeaderWidths, normalizeMetaDimension } from './column-render-width.util';

type RenderMeta = Pick<
  TableColumnRenderState,
  | 'headerWidth'
  | 'headerMinWidth'
  | 'headerMaxWidth'
  | 'label'
  | 'hiddenHeaderLabel'
  | 'alignEnd'
  | 'cellHeight'
  | 'cellMaxLines'
  | 'rowHeader'
  | 'rowActivationAttribute'
>;

/** Lines that a cell shows before it cuts its text, or `null` without a limit. */
export const readCellMaxLines = (meta?: { readonly cellMaxLines?: number }): number | null =>
  normalizeCellMaxLines(meta?.cellMaxLines ?? DEFAULT_CELL_MAX_LINES);

// A stable definition can still read signals through metadata getters.
// Resolve the values before reuse so Angular keeps tracking those signals.
export const readRenderMeta = <TData extends RowData>(column: Column<TData, unknown>, resizedDimension: string | null): RenderMeta => {
  const meta = column.columnDef.meta;

  return {
    ...buildHeaderWidths(meta, resizedDimension),
    label: resolveColumnLabel(column),
    hiddenHeaderLabel: normalizeColumnLabel(meta?.hiddenHeaderLabel),
    alignEnd: meta?.align === 'end',
    cellHeight: normalizeMetaDimension(meta?.cellHeight),
    cellMaxLines: readCellMaxLines(meta),
    rowHeader: !!meta?.rowHeader,
    rowActivationAttribute: meta?.rowActivation === false ? 'false' : null
  };
};

export const matchesRenderMeta = (previous: TableColumnRenderState, meta: RenderMeta): boolean =>
  previous.headerWidth === meta.headerWidth &&
  previous.headerMinWidth === meta.headerMinWidth &&
  previous.headerMaxWidth === meta.headerMaxWidth &&
  previous.label === meta.label &&
  previous.hiddenHeaderLabel === meta.hiddenHeaderLabel &&
  previous.alignEnd === meta.alignEnd &&
  previous.cellHeight === meta.cellHeight &&
  previous.cellMaxLines === meta.cellMaxLines &&
  previous.rowHeader === meta.rowHeader &&
  previous.rowActivationAttribute === meta.rowActivationAttribute;
