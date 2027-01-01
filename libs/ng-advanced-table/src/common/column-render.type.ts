import type { NatTableUserState } from './table-state.type';

export type ColumnReorderZone = 'left' | 'center' | 'right';

/** `-1` is toward the first column, which is to the right in a right-to-left table. */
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

export type ColumnRenderStateContext = {
  readonly widths: Record<string, number>;
  readonly state: NatTableUserState;
  readonly userColumnSizing: Record<string, TableColumnSizingState>;
  /** The pinned columns, from the outer edge of the table. */
  readonly left: readonly { readonly id: string }[];
  readonly right: readonly { readonly id: string }[];
  readonly leftOffsets: ReadonlyMap<string, number>;
  readonly rightOffsets: ReadonlyMap<string, number>;
  /** The offsets in CSS until the region is measured, when the numbers are estimates. */
  readonly cssOffsets?: ReadonlyMap<string, string>;
};
