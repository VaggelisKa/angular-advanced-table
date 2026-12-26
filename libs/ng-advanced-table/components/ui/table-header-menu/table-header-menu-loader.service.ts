import { Injectable, Injector, inject, onIdle, runInInjectionContext } from '@angular/core';
import type { Type } from '@angular/core';

import type { NatTableHeaderMenu } from './table-header-menu';

/**
 * Downloads the column menu once for the whole app, so that tables without a
 * column menu never pay for it.
 */
@Injectable({ providedIn: 'root' })
export class NatTableHeaderMenuLoader {
  private readonly injector = inject(Injector);
  private menu: Type<NatTableHeaderMenu> | null = null;
  private prefetching = false;

  /** The menu component, or `null` until it is downloaded. */
  public get loaded(): Type<NatTableHeaderMenu> | null {
    return this.menu;
  }

  /** Rejects when the download fails. The next call tries again. */
  public async load(): Promise<Type<NatTableHeaderMenu>> {
    this.menu ??= (await import('./table-header-menu')).NatTableHeaderMenu;

    return this.menu;
  }

  /**
   * Downloads the menu when the browser is idle, so that the first opening is
   * instant and also works if the connection drops later.
   */
  public prefetch(): void {
    if (this.prefetching) return;

    this.prefetching = true;
    void runInInjectionContext(this.injector, onIdle)
      .then(async () => this.load())
      // Opening the menu tries again and reports the failure.
      .catch(() => undefined);
  }
}
