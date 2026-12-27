import { DEFAULT_NUMBER_FORMATTER } from '../common/locale-formatter.const';
import { NAT_EN_LOCALE_ID } from '../common/locale-id.const';
import { NAT_EN_RENDER_METRICS_LOCALE_LABELS } from '../common/render-metrics.const';
import type {
  NatTableRenderMetricsColumnIntl,
  NatTableRenderMetricsFilterIntl,
  NatTableRenderMetricsIntl,
  NatTableRenderMetricsIntlConfig,
  NatTableRenderMetricsIntlStaticProviderConfig,
  NatTableRenderMetricsLocalesMap,
  NatTableRenderMetricsPanelIntl,
  NatTableRenderMetricsWidgetsIntl
} from '../common/render-metrics.type';
import { matchNatTableLocaleId } from './locale-lookup.util';

const mergeRenderMetricsFilterText = (
  parent?: NatTableRenderMetricsFilterIntl,
  override?: NatTableRenderMetricsFilterIntl
): Partial<NatTableRenderMetricsFilterIntl> => ({
  heading: override?.heading ?? parent?.heading,
  groupAriaLabel: override?.groupAriaLabel ?? parent?.groupAriaLabel,
  idleCaption: override?.idleCaption ?? parent?.idleCaption
});

const mergeRenderMetricsFilterFormatters = (
  parent?: NatTableRenderMetricsFilterIntl,
  override?: NatTableRenderMetricsFilterIntl
): Partial<NatTableRenderMetricsFilterIntl> => ({
  rowSampleCaption: override?.rowSampleCaption ?? parent?.rowSampleCaption,
  options: override?.options ?? parent?.options
});

export const mergeRenderMetricsFilterIntl = (
  parent?: NatTableRenderMetricsFilterIntl,
  override?: NatTableRenderMetricsFilterIntl
): NatTableRenderMetricsFilterIntl => ({
  ...mergeRenderMetricsFilterText(parent, override),
  ...mergeRenderMetricsFilterFormatters(parent, override)
});

const mergeRenderMetricsPanelText = (
  parent?: NatTableRenderMetricsPanelIntl,
  override?: NatTableRenderMetricsPanelIntl
): Partial<NatTableRenderMetricsPanelIntl> => ({
  ariaLabel: override?.ariaLabel ?? parent?.ariaLabel,
  toneLabel: override?.toneLabel ?? parent?.toneLabel,
  idleSummary: override?.idleSummary ?? parent?.idleSummary
});

const mergeRenderMetricsPanelFormatters = (
  parent?: NatTableRenderMetricsPanelIntl,
  override?: NatTableRenderMetricsPanelIntl
): Partial<NatTableRenderMetricsPanelIntl> => ({
  rowSampleSummary: override?.rowSampleSummary ?? parent?.rowSampleSummary,
  duration: override?.duration ?? parent?.duration
});

export const mergeRenderMetricsPanelIntl = (
  parent?: NatTableRenderMetricsPanelIntl,
  override?: NatTableRenderMetricsPanelIntl
): NatTableRenderMetricsPanelIntl => ({
  ...mergeRenderMetricsPanelText(parent, override),
  ...mergeRenderMetricsPanelFormatters(parent, override)
});

const mergeRenderMetricsColumnText = (
  parent?: NatTableRenderMetricsColumnIntl,
  override?: NatTableRenderMetricsColumnIntl
): Partial<NatTableRenderMetricsColumnIntl> => ({
  header: override?.header ?? parent?.header,
  pendingLabel: override?.pendingLabel ?? parent?.pendingLabel
});

const mergeRenderMetricsColumnFormatters = (
  parent?: NatTableRenderMetricsColumnIntl,
  override?: NatTableRenderMetricsColumnIntl
): Partial<NatTableRenderMetricsColumnIntl> => ({
  unitSuffix: override?.unitSuffix ?? parent?.unitSuffix,
  duration: override?.duration ?? parent?.duration
});

export const mergeRenderMetricsColumnIntl = (
  parent?: NatTableRenderMetricsColumnIntl,
  override?: NatTableRenderMetricsColumnIntl
): NatTableRenderMetricsColumnIntl => ({
  ...mergeRenderMetricsColumnText(parent, override),
  ...mergeRenderMetricsColumnFormatters(parent, override)
});

const mergeRenderMetricsWidgetsIntl = (
  parent: NatTableRenderMetricsWidgetsIntl | undefined,
  override: NatTableRenderMetricsWidgetsIntl | undefined
): NatTableRenderMetricsWidgetsIntl => ({
  filter: mergeRenderMetricsFilterIntl(parent?.filter, override?.filter),
  panel: mergeRenderMetricsPanelIntl(parent?.panel, override?.panel),
  column: mergeRenderMetricsColumnIntl(parent?.column, override?.column)
});

const mergeNatTableRenderMetricsIntl = (
  parent: NatTableRenderMetricsIntl | undefined,
  override: NatTableRenderMetricsIntl
): NatTableRenderMetricsIntl => ({
  renderMetrics: mergeRenderMetricsWidgetsIntl(parent?.renderMetrics, override.renderMetrics),
  formatNumber: override.formatNumber ?? parent?.formatNumber ?? DEFAULT_NUMBER_FORMATTER
});

const mergeNatTableRenderMetricsLocaleIntl = (
  parent?: NatTableRenderMetricsIntl,
  override?: NatTableRenderMetricsIntl
): NatTableRenderMetricsIntl => mergeNatTableRenderMetricsIntl(parent, override ?? {});

const mergeLocaleMaps = (
  parentLocales: NatTableRenderMetricsLocalesMap,
  overrideLocales: NatTableRenderMetricsLocalesMap
): NatTableRenderMetricsLocalesMap => {
  const merged: NatTableRenderMetricsLocalesMap = {};

  for (const [localeId, labels] of Object.entries(parentLocales)) {
    merged[localeId] = mergeNatTableRenderMetricsLocaleIntl(undefined, labels);
  }

  for (const [localeId, labels] of Object.entries(overrideLocales)) {
    merged[localeId] = mergeNatTableRenderMetricsLocaleIntl(merged[localeId], labels);
  }

  return merged;
};

const isRenderMetricsIntlConfig = (config: NatTableRenderMetricsIntlStaticProviderConfig): config is NatTableRenderMetricsIntlConfig =>
  'locales' in config;

const normalizeRenderMetricsIntlProviderConfig = (
  config: NatTableRenderMetricsIntlStaticProviderConfig
): NatTableRenderMetricsIntlConfig => {
  if (isRenderMetricsIntlConfig(config)) return config;

  return {
    locales: {
      [NAT_EN_LOCALE_ID]: config
    }
  };
};

export const mergeNatTableRenderMetricsIntlConfig = (
  parent: NatTableRenderMetricsIntlConfig,
  override: NatTableRenderMetricsIntlStaticProviderConfig
): NatTableRenderMetricsIntlConfig => {
  const overrideConfig = normalizeRenderMetricsIntlProviderConfig(override);

  return {
    locales: mergeLocaleMaps(parent.locales ?? {}, overrideConfig.locales ?? {})
  };
};

export const formatNatTableRenderMetricsNumber = (
  intl: NatTableRenderMetricsIntl,
  value: number,
  options?: Intl.NumberFormatOptions,
  locale?: string
): string => (intl.formatNumber ?? DEFAULT_NUMBER_FORMATTER)(value, options, locale);

export const resolveNatTableRenderMetricsIntl = (intl: NatTableRenderMetricsIntlConfig, locale: string): NatTableRenderMetricsIntl => {
  const englishIntl = intl.locales?.[NAT_EN_LOCALE_ID] ?? NAT_EN_RENDER_METRICS_LOCALE_LABELS;
  const matchedId = matchNatTableLocaleId(intl.locales, locale);

  return mergeNatTableRenderMetricsIntl(englishIntl, (matchedId !== null ? intl.locales?.[matchedId] : undefined) ?? {});
};
