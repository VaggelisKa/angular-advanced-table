import type { RowData } from '@tanstack/angular-table';

import type { CellContext, ColumnDef, FilterFn } from 'ng-advanced-table';
import {
  NAT_EN_LOCALE_ID,
  formatNatTableRenderMetricsNumber,
  injectNatTableRenderMetricsIntl,
  mergeRenderMetricsColumnIntl,
  resolveNatTableRenderMetricsIntl
} from 'ng-advanced-table/locale';
import type { NatTableRenderMetricsIntlConfig } from 'ng-advanced-table/locale';

import { RENDER_METRIC_COLUMN_ID } from '../common/type';
import type { WithRenderMetricsColumnOptions } from '../common/type';
import type { NatTableRenderMetricsStore } from './store';
import { isRenderFilterValue } from './tone';

const resolveRenderMetricsIntlConfig = (intlConfig: NatTableRenderMetricsIntlConfig | undefined): NatTableRenderMetricsIntlConfig =>
  intlConfig ?? injectNatTableRenderMetricsIntl();

const createMetricsFilterFn = <TData extends RowData>(store: NatTableRenderMetricsStore): FilterFn<TData> => {
  return (row, _columnId, filterValue) => {
    const activeFilter = isRenderFilterValue(filterValue) ? filterValue : 'all';

    if (activeFilter === 'all') {
      return true;
    }

    const metric = store.rowMetric(row.id);

    if (!metric) {
      return true;
    }

    return metric.tone === activeFilter;
  };
};

type ResolvedUtilsIntl = ReturnType<typeof resolveNatTableRenderMetricsIntl>;
type ResolvedColumnIntl = ReturnType<typeof mergeRenderMetricsColumnIntl>;

type MetricsCellConfig = {
  readonly store: NatTableRenderMetricsStore;
  readonly utilsIntl: ResolvedUtilsIntl;
  readonly columnIntl: ResolvedColumnIntl;
  readonly locale: string;
  readonly pendingLabel: string;
  readonly unitSuffix: string;
};

const createMetricsCell = <TData extends RowData>(config: MetricsCellConfig): ((info: CellContext<TData, unknown>) => unknown) => {
  const { store, utilsIntl, columnIntl, locale, pendingLabel, unitSuffix } = config;

  return (info) => {
    const metric = store.rowMetric(info.row.id);

    if (!metric) {
      return pendingLabel;
    }

    const durationMsText = formatNatTableRenderMetricsNumber(
      utilsIntl,
      metric.durationMs,
      {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
      },
      locale
    );

    return (
      columnIntl.duration?.({
        durationMsValue: metric.durationMs,
        durationMsText
      }) ?? `${durationMsText}${unitSuffix}`
    );
  };
};

/**
 * Appends a "render" column that shows each row's latest render time and filters by its tone. Feed
 * `store` from `<nat-grid (rowRendered)>`.
 *
 * Call it from an injection context to apply the `provideNatTableRenderMetricsIntl(...)` defaults.
 * For a reactive column builder, capture the config with `injectNatTableRenderMetricsIntl()` during
 * construction and pass it as `options.intlConfig`, so that the surrounding `computed(...)` tracks
 * provider and locale changes. Without either, the built-in defaults apply.
 */
export const withRenderMetricsColumn = <TData extends RowData>(
  columns: readonly ColumnDef<TData, unknown>[],
  store: NatTableRenderMetricsStore,
  options: WithRenderMetricsColumnOptions = {}
): ColumnDef<TData, unknown>[] => {
  const utilsIntlConfig = resolveRenderMetricsIntlConfig(options.intlConfig);
  const locale = options.locale ?? NAT_EN_LOCALE_ID;
  const utilsIntl = resolveNatTableRenderMetricsIntl(utilsIntlConfig, locale);
  const columnIntl = mergeRenderMetricsColumnIntl(utilsIntl.renderMetrics?.column, options);
  const columnId = options.columnId ?? RENDER_METRIC_COLUMN_ID;
  const pendingLabel = columnIntl.pendingLabel ?? '';
  const unitSuffix = columnIntl.unitSuffix ?? '';
  const header = columnIntl.header ?? '';

  const metricsColumn: ColumnDef<TData, unknown> = {
    id: columnId,
    header,
    size: options.size ?? 110,
    minSize: options.minSize ?? 80,
    maxSize: options.maxSize,
    meta: {
      label: header,
      align: 'end'
    },
    enableGlobalFilter: false,
    enableHiding: false,
    enablePinning: false,
    enableSorting: false,
    filterFn: createMetricsFilterFn(store),
    cell: createMetricsCell({ store, utilsIntl, columnIntl, locale, pendingLabel, unitSuffix })
  };

  return [...columns, metricsColumn];
};
