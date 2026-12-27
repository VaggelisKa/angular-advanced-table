import type { NatTableRenderMetricsColumnIntl, NatTableRenderMetricsIntlConfig } from 'ng-advanced-table/locale';

export type WithRenderMetricsColumnOptions = {
  readonly locale?: string;
  /**
   * Read this with `injectNatTableRenderMetricsIntl()` during construction, then pass it from a
   * `computed(...)` column builder, so that provider changes are tracked without calling
   * `inject(...)` outside an injection context.
   */
  readonly intlConfig?: NatTableRenderMetricsIntlConfig;
  /** Defaults to `__rowRenderMetric`. */
  readonly columnId?: string;
  readonly size?: number;
  readonly minSize?: number;
  readonly maxSize?: number;
} & NatTableRenderMetricsColumnIntl;

export type RowRenderTone = 'fast' | 'watch' | 'slow';

export type RowRenderFilterValue = RowRenderTone | 'all';

export type RowRenderMetric = Readonly<{
  readonly durationMs: number;
  /** Epoch timestamp. */
  readonly measuredAt: number;
  readonly tone: RowRenderTone;
}>;

export type RowRenderMetrics = Readonly<Record<string, RowRenderMetric>>;

export type RowRenderMeasurement = Readonly<{
  readonly durationMs: number;
  readonly averageRowDurationMs: number;
  readonly rowCount: number;
  /** Approximate. */
  readonly rowsPerSecond: number;
}>;

export const RENDER_METRIC_COLUMN_ID = '__rowRenderMetric';
