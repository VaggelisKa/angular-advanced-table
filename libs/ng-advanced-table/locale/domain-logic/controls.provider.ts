import { InjectionToken } from '@angular/core';
import type { Provider } from '@angular/core';

import type { NatTableControlsIntlProviderConfig, NatTableControlsLocalesProviderConfig } from '../common/controls-provider.type';
import { NAT_TABLE_BUILT_IN_CONTROLS_LOCALES } from '../common/controls.const';
import type { NatTableControlsIntlConfig, NatTableControlsIntlStaticProviderConfig } from '../common/controls.type';
import { mergeNatTableControlsIntlConfig } from '../utils/controls.util';
import { createNatTableMergedProvider, mapNatTableProviderConfig } from './provider-factory';

const NAT_TABLE_CONTROLS_DEFAULT_INTL: NatTableControlsIntlConfig = {
  locales: NAT_TABLE_BUILT_IN_CONTROLS_LOCALES
};

export const NAT_TABLE_CONTROLS_INTL = new InjectionToken<NatTableControlsIntlConfig>('NAT_TABLE_CONTROLS_INTL', {
  providedIn: 'root',
  factory: (): NatTableControlsIntlConfig => NAT_TABLE_CONTROLS_DEFAULT_INTL
});

/**
 * Default labels and number formatting for the companion controls in
 * `ng-advanced-table/components`. Takes a static config, a signal, or a factory that returns
 * either.
 *
 * Nested providers merge with parent defaults, so a feature-level provider can override a subset of
 * the app-level copy.
 */
export const provideNatTableControlsIntl = (intl: NatTableControlsIntlProviderConfig): Provider[] =>
  createNatTableMergedProvider<NatTableControlsIntlConfig, NatTableControlsIntlStaticProviderConfig>(
    NAT_TABLE_CONTROLS_INTL,
    NAT_TABLE_CONTROLS_DEFAULT_INTL,
    intl,
    mergeNatTableControlsIntlConfig
  );

/**
 * Registers companion-control locale dictionaries on top of built-in English, such as
 * `{ da: NAT_DA_CONTROLS_LOCALE_LABELS }`. Call this only when using
 * `ng-advanced-table/components`.
 */
export const provideNatTableControlsLocales = (overrides: NatTableControlsLocalesProviderConfig = {}): Provider[] =>
  provideNatTableControlsIntl(mapNatTableProviderConfig(overrides, (locales) => ({ locales })));
