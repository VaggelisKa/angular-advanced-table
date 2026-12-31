import type { RowData } from '@tanstack/angular-table';

import type { Column } from './table-features.type';
import type { NatTableUserState } from './table-state.type';

export type ColumnReorderZone = 'left' | 'center' | 'right';

/** -1 is left, 1 is right. */
export type ColumnReorderKeyboardDirection = -1 | 1;

export type NatTableColumnReorderResult = {
  readonly movingColumnId: string;
  readonly zone: ColumnReorderZone;
  readonly nextVisibleZoneOrder: readonly string[];
};

export type TableColumnAccessibilityState = {
  readonly id: string;
  readonly label: string;
  readonly visible: boolean;
};

export type TableColumnSizingState = {
  readonly hasSize: boolean;
  readonly hasMinSize: boolean;
  readonly hasMaxSize: boolean;
};

export type TableColumnRenderState = {
  readonly label: string;
  readonly hiddenHeaderLabel: string | null;
  readonly alignEnd: boolean;
  readonly pinnedLeft: boolean;
  readonly pinnedRight: boolean;
  readonly hasPinnedEdgeLeft: boolean;
  readonly hasPinnedEdgeRight: boolean;
  readonly left: number | null;
  readonly right: number | null;
  readonly width: string | null;
  readonly minWidth: string | null;
  readonly maxWidth: string | null;
  readonly constrainedWidth: boolean;
  readonly headerWidth: string | null;
  readonly headerMinWidth: string | null;
  readonly headerMaxWidth: string | null;
  readonly headerConstrainedWidth: boolean;
  readonly cellHeight: string | null;
  readonly cellMaxLines: number | null;
  readonly ariaSort: 'ascending' | 'descending' | null;
  readonly rowHeader: boolean;
  readonly rowActivationAttribute: 'false' | null;
  readonly headerClassMap: string;
  readonly cellClassMap: string;
};

/** What the renderers pass around. Apps read these states as `TableColumnRenderState`. */
export type LaidOutColumnState = TableColumnRenderState & {
  /** The pinned offset in CSS until the region is measured, when `left` and `right` are estimates. */
  readonly cssOffset?: string;
};

export type ColumnRenderStateContext<TData extends RowData> = {
  readonly widths: Record<string, number>;
  readonly state: NatTableUserState;
  readonly userColumnSizing: Record<string, TableColumnSizingState>;
  readonly primarySortColumnId: string | null;
  readonly leftVisibleColumns: Column<TData, unknown>[];
  readonly rightVisibleColumns: Column<TData, unknown>[];
  readonly leftPinnedIds: ReadonlySet<string>;
  readonly rightPinnedIds: ReadonlySet<string>;
  readonly leftOffsets: Record<string, number>;
  readonly rightOffsets: Record<string, number>;
  readonly cssOffsets?: Record<string, string>;
};
