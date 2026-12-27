import { InjectionToken } from '@angular/core';
import type { Provider } from '@angular/core';

import { NAT_TABLE_BUILT_IN_LOCALES } from '../common/accessibility.const';
import type {
  NatTableIntlConfig,
  NatTableIntlProviderConfig,
  NatTableIntlStaticProviderConfig,
  NatTableLocalesProviderConfig
} from '../common/accessibility.type';
import { mergeNatTableIntlConfig } from '../utils/accessibility.util';
import { createNatTableMergedProvider, mapNatTableProviderConfig } from './provider-factory';

const NAT_TABLE_DEFAULT_INTL: NatTableIntlConfig = {
  locales: NAT_TABLE_BUILT_IN_LOCALES
};

export const NAT_TABLE_INTL = new InjectionToken<NatTableIntlConfig>('NAT_TABLE_INTL', {
  providedIn: 'root',
  factory: (): NatTableIntlConfig => NAT_TABLE_DEFAULT_INTL
});

/**
 * Default table labels, announcement formatters and number formatting. Takes a static config, a
 * signal, or a factory that returns either.
 *
 * Nested providers merge with parent defaults, so a feature-level provider can override a subset of
 * the app-level copy.
 */
export const provideNatTableIntl = (intl: NatTableIntlProviderConfig): Provider[] =>
  createNatTableMergedProvider<NatTableIntlConfig, NatTableIntlStaticProviderConfig>(
    NAT_TABLE_INTL,
    NAT_TABLE_DEFAULT_INTL,
    intl,
    mergeNatTableIntlConfig
  );

/**
 * Registers table locale dictionaries on top of the built-in English default.
 *
 * Pass the dictionaries the application uses, such as `{ da: NAT_DA_LOCALE_LABELS }`, along with
 * any custom ids. A partial entry merges onto the locale id it names. Instance-specific copy such
 * as table names, captions, descriptions and column labels should stay on component inputs or
 * column definitions.
 */
export const provideNatTableLocales = (overrides: NatTableLocalesProviderConfig = {}): Provider[] =>
  provideNatTableIntl(mapNatTableProviderConfig(overrides, (locales) => ({ locales })));
