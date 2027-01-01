export { NAT_TABLE_BODY_STATE, NAT_TABLE_DATA_STATUS } from './table-status.const';

export type { NatTableRowRenderedEvent } from './row-render.type';

export type { NatTableAccessibilityText } from 'ng-advanced-table/locale';

export type {
  NatTableBodyState,
  NatTableDataStatus,
  NatTableEmptyTemplateContext,
  NatTableErrorTemplateContext,
  NatTableLoadingTemplateContext
} from './table-status.type';

export type {
  NatTableCellRef,
  NatTableCellTemplateContext,
  NatTableCellTemplateRenderer,
  NatTableColumn,
  NatTableRow
} from './cell-template.type';

export type { NatTableColumnId, NatTableColumnValue } from './cell-template-inference.type';

export type { NatListItemTemplateContext } from './list-item-template.type';

export type { NatTableCellTone, NatTableColumnMeta, NatTableColumnMoveDirection, NatTableValueComponent } from './column-meta.type';

export type { NatTableColumnReorderResult } from './column-render.type';

// Internal: only `ng-advanced-table/components` may use it. It can change in any release.
export type { NatTablePreparableCell as ɵNatTablePreparableCell } from './preparable-cell.type';

export type { NatTableRowActivateEvent, NatTableRowIdGetter } from './row.type';

export type { NatTableRowPlaceholderTemplateContext } from './row-placeholder.type';

export type { NatTableRowRenderStrategy, NatTableVirtualItem } from './row-render-strategy.type';

// Internal: only `ng-advanced-table/virtualization` may use these. They can change in any release.
export { NAT_TABLE_ROW_STEPS as ɵNAT_TABLE_ROW_STEPS } from './row-steps.type';

export type { NatTableRowSteps as ɵNatTableRowSteps, NatTableRowStepsBody as ɵNatTableRowStepsBody } from './row-steps.type';

export type {
  NatTableColumnField as ɵNatTableColumnField,
  NatTableColumnWindowHost as ɵNatTableColumnWindowHost
} from './row-window-host.type';

export { NAT_TABLE_ROW_WINDOW_HOST } from './row-window-host.type';

export type { NatTableRowWindowHost } from './row-window-host.type';

export type { NatTableSortIndicatorContext } from './sort.type';

export type { NatTableSubHeaderGroup, NatTableSubHeaderTemplateContext } from './sub-header.type';

export type {
  NatTableMode,
  NatTableModeConfiguration,
  NatTableQueryState,
  NatTableUiState,
  NatTableUserState,
  NatTableViewState
} from './table-state.type';

export type {
  NatTableColumnResizeMode,
  NatTableColumnSizingMode,
  NatTableDirection,
  NatTableSurfaceConfig,
  NatTableSurfaceSources
} from './table-surface-config.type';

export type { NatTableUiController } from './ui-controller.type';
