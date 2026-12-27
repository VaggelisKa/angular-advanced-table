import type { Signal } from '@angular/core';

export type NatTableRenderMetricsNumberFormatter = (value: number, options?: Intl.NumberFormatOptions, locale?: string) => string;

export type RowRenderTone = 'fast' | 'watch' | 'slow';

export type RowRenderFilterOption = {
  readonly value: RowRenderTone | 'all';
  readonly label: string;
  readonly description: string;
};

export type NatTableRenderMetricsRowCountContext = {
  readonly rowCountValue: number;
  readonly rowCountText: string;
};

export type NatTableRenderMetricsDurationContext = {
  readonly durationMsValue: number;
  readonly durationMsText: string;
};

export type NatTableRenderMetricsFilterIntl = {
  readonly heading?: string;
  readonly groupAriaLabel?: string;
  readonly idleCaption?: string;
  readonly rowSampleCaption?: (context: NatTableRenderMetricsRowCountContext) => string;
  readonly options?: readonly RowRenderFilterOption[];
};

export type NatTableRenderMetricsPanelIntl = {
  readonly ariaLabel?: string;
  readonly toneLabel?: (tone: RowRenderTone | 'idle') => string;
  readonly idleSummary?: string;
  readonly rowSampleSummary?: (context: NatTableRenderMetricsRowCountContext) => string;
  readonly duration?: (context: NatTableRenderMetricsDurationContext) => string;
};

export type NatTableRenderMetricsColumnIntl = {
  readonly header?: string;
  readonly pendingLabel?: string;
  /** Appended to measurement values when `duration` is omitted. */
  readonly unitSuffix?: string;
  readonly duration?: (context: NatTableRenderMetricsDurationContext) => string;
};

export type NatTableRenderMetricsWidgetsIntl = {
  readonly filter?: NatTableRenderMetricsFilterIntl;
  readonly panel?: NatTableRenderMetricsPanelIntl;
  readonly column?: NatTableRenderMetricsColumnIntl;
};

export type NatTableRenderMetricsIntl = {
  readonly renderMetrics?: NatTableRenderMetricsWidgetsIntl;
  readonly formatNumber?: NatTableRenderMetricsNumberFormatter;
};

export type NatTableRenderMetricsIntlConfig = {
  readonly locales?: Record<string, NatTableRenderMetricsIntl>;
};

export type NatTableRenderMetricsIntlStaticProviderConfig = NatTableRenderMetricsIntl | NatTableRenderMetricsIntlConfig;

export type NatTableRenderMetricsIntlProviderSource =
  | NatTableRenderMetricsIntlStaticProviderConfig
  | Signal<NatTableRenderMetricsIntlStaticProviderConfig>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableRenderMetricsIntlProviderFactory = () => NatTableRenderMetricsIntlProviderSource;

export type NatTableRenderMetricsIntlProviderConfig =
  | NatTableRenderMetricsIntlProviderSource
  | NatTableRenderMetricsIntlProviderFactory;

export type NatTableRenderMetricsLocalesMap = Record<string, NatTableRenderMetricsIntl>;

export type NatTableRenderMetricsLocalesProviderSource = NatTableRenderMetricsLocalesMap | Signal<NatTableRenderMetricsLocalesMap>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableRenderMetricsLocalesProviderFactory = () => NatTableRenderMetricsLocalesProviderSource;

export type NatTableRenderMetricsLocalesProviderConfig =
  | NatTableRenderMetricsLocalesProviderSource
  | NatTableRenderMetricsLocalesProviderFactory;
