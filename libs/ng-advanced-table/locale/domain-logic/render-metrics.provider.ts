import { InjectionToken, assertInInjectionContext, inject } from '@angular/core';
import type { Provider } from '@angular/core';

import { NAT_TABLE_BUILT_IN_RENDER_METRICS_LOCALES } from '../common/render-metrics.const';
import type {
  NatTableRenderMetricsIntlConfig,
  NatTableRenderMetricsIntlProviderConfig,
  NatTableRenderMetricsIntlStaticProviderConfig,
  NatTableRenderMetricsLocalesProviderConfig
} from '../common/render-metrics.type';
import { mergeNatTableRenderMetricsIntlConfig } from '../utils/render-metrics.util';
import { createNatTableMergedProvider, mapNatTableProviderConfig } from './provider-factory';

const NAT_TABLE_RENDER_METRICS_DEFAULT_INTL: NatTableRenderMetricsIntlConfig = {
  locales: NAT_TABLE_BUILT_IN_RENDER_METRICS_LOCALES
};

export const NAT_TABLE_RENDER_METRICS_INTL = new InjectionToken<NatTableRenderMetricsIntlConfig>('NAT_TABLE_RENDER_METRICS_INTL', {
  providedIn: 'root',
  factory: (): NatTableRenderMetricsIntlConfig => NAT_TABLE_RENDER_METRICS_DEFAULT_INTL
});

/**
 * Default labels and number formatting for the render-metrics helpers. Takes a static config, a
 * signal, or a factory that returns either.
 *
 * Nested providers merge with parent defaults, so a feature-level provider can override a subset of
 * the app-level copy.
 */
export const provideNatTableRenderMetricsIntl = (intl: NatTableRenderMetricsIntlProviderConfig): Provider[] =>
  createNatTableMergedProvider<NatTableRenderMetricsIntlConfig, NatTableRenderMetricsIntlStaticProviderConfig>(
    NAT_TABLE_RENDER_METRICS_INTL,
    NAT_TABLE_RENDER_METRICS_DEFAULT_INTL,
    intl,
    mergeNatTableRenderMetricsIntlConfig
  );

/**
 * Registers render-metrics locale dictionaries on top of built-in English, such as
 * `{ da: NAT_DA_RENDER_METRICS_LOCALE_LABELS }`. Call this only when using
 * `ng-advanced-table/render-metrics`.
 */
export const provideNatTableRenderMetricsLocales = (overrides: NatTableRenderMetricsLocalesProviderConfig = {}): Provider[] =>
  provideNatTableRenderMetricsIntl(mapNatTableProviderConfig(overrides, (locales) => ({ locales })));

/** Falls back to the built-in default config outside an injection context. */
export const injectNatTableRenderMetricsIntl = (): NatTableRenderMetricsIntlConfig => {
  try {
    assertInInjectionContext(injectNatTableRenderMetricsIntl);
  } catch {
    return NAT_TABLE_RENDER_METRICS_DEFAULT_INTL;
  }

  return inject(NAT_TABLE_RENDER_METRICS_INTL);
};
