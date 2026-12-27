import type { Signal } from '@angular/core';

import type { NatTableControlsIntlStaticProviderConfig, NatTableControlsLocalesMap } from './controls.type';

export type NatTableControlsIntlProviderSource =
  | NatTableControlsIntlStaticProviderConfig
  | Signal<NatTableControlsIntlStaticProviderConfig>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableControlsIntlProviderFactory = () => NatTableControlsIntlProviderSource;

export type NatTableControlsIntlProviderConfig = NatTableControlsIntlProviderSource | NatTableControlsIntlProviderFactory;

export type NatTableControlsLocalesProviderSource = NatTableControlsLocalesMap | Signal<NatTableControlsLocalesMap>;

/** Resolved once inside Angular dependency injection, so `inject(...)` works. */
export type NatTableControlsLocalesProviderFactory = () => NatTableControlsLocalesProviderSource;

export type NatTableControlsLocalesProviderConfig = NatTableControlsLocalesProviderSource | NatTableControlsLocalesProviderFactory;
