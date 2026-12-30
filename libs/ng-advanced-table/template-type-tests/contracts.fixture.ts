import type {
  Equal,
  Expect,
  NatTableColumnMeta as InternalColumnMeta,
  NatTableRenderMetricsController as InternalController,
  NatTableSortIndicatorContext as InternalSortContext,
  NatTableUiController as InternalUiController,
  NatTableUserState as InternalState
} from 'ng-advanced-table/testing';

import type {
  ColumnDef,
  NatTableColumnMeta,
  NatTableColumnMoveDirection,
  NatTableRowRenderStrategy,
  NatTableSortIndicatorContext,
  NatTableUiController,
  NatTableUiState,
  NatTableUserState
} from 'ng-advanced-table';
import type { NatTableColumnMeta as UiColumnMeta, NatTableSortIndicatorContext as UiSortContext } from 'ng-advanced-table/components';
import type { NatTableControlsIntlConfig, NatTableIntlConfig, NatTableRenderMetricsIntlConfig } from 'ng-advanced-table/locale';
import type {
  NatTableColumnMeta as MetricsColumnMeta,
  NatTableRenderMetricsController,
  NatTableRenderMetricsState
} from 'ng-advanced-table/render-metrics';

type Reading = { readonly durationMs: number };

export type TableContracts = [
  Expect<Equal<NatTableUserState, InternalState>>,
  Expect<Equal<NatTableColumnMeta<Reading, number>, InternalColumnMeta<Reading, number>>>,
  Expect<Equal<NatTableSortIndicatorContext<Reading>, InternalSortContext<Reading>>>,
  Expect<Equal<NatTableUiController<Reading>, InternalUiController<Reading>>>,
  Expect<Equal<NatTableUiState, InternalState>>,
  Expect<Equal<UiColumnMeta<Reading, number>, InternalColumnMeta<Reading, number>>>,
  Expect<Equal<UiSortContext<Reading>, InternalSortContext<Reading>>>,
  Expect<Equal<keyof NatTableIntlConfig, 'locales'>>,
  Expect<Equal<keyof NatTableControlsIntlConfig, 'locales'>>,
  Expect<Equal<keyof NatTableRenderMetricsIntlConfig, 'locales'>>,
  Expect<Equal<NatTableRenderMetricsState, InternalState>>,
  Expect<Equal<MetricsColumnMeta<Reading, number>, InternalColumnMeta<Reading, number>>>,
  Expect<Equal<NatTableRenderMetricsController<Reading>, InternalController<Reading>>>
];

export const strategyKeys = ['items', 'totalSize', 'rowHeight'] satisfies (keyof NatTableRowRenderStrategy)[];
export const paginationKey: keyof NatTableUserState = 'pagination';
export const directions = ['left', 'right'] satisfies NatTableColumnMoveDirection[];

export const column: ColumnDef<Reading, number> = {
  accessorKey: 'durationMs',
  meta: {
    hiddenHeaderLabel: 'Duration',
    align: 'end',
    cellHeight: '3rem',
    cellMaxLines: 1,
    headerSize: 96,
    headerMinSize: '6rem',
    headerMaxSize: 144,
    export: {
      enabled: true,
      header: 'Render duration',
      value: ({ value }) => value
    },
    cellTone: (context) => (context.getValue() > 16 ? 'warning' : 'neutral')
  } satisfies MetricsColumnMeta<Reading, number>
};

export const meta: UiColumnMeta<Reading, number> = {
  rowHeader: true,
  cellHeight: 48,
  cellMaxLines: Infinity,
  cellTone: (context) => (context.getValue() > 0 ? 'positive' : null)
};
