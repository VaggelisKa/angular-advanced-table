import type { InjectOptions, ProviderToken, WritableSignal } from '@angular/core';
import { Injector, runInInjectionContext, signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';
import { TanStackTableCellToken, TanStackTableToken, injectFlexRenderContext } from '@tanstack/angular-table';

import type { CellContext } from '../common/table-features.type';

export type StaticCellContext = CellContext<RowData>;

let flexContextToken: unknown;

/** TanStack does not export this token, so learn it from the function that injects it. */
const readFlexContextToken = (): unknown => {
  if (flexContextToken === undefined) {
    const probe = {
      get: (token: unknown): object => {
        flexContextToken = token;

        return {};
      }
    };

    runInInjectionContext(probe as unknown as Injector, injectFlexRenderContext);
  }

  return flexContextToken;
};

/**
 * Provides what `flexRender` provides to a cell's component. The reactive
 * context is only built for the few components that inject it.
 */
export class StaticCellInjector extends Injector {
  private live?: { readonly context: WritableSignal<StaticCellContext>; readonly proxy: StaticCellContext };

  public constructor(
    private readonly parent: Injector,
    private context: StaticCellContext
  ) {
    super();
  }

  public setContext(context: StaticCellContext): void {
    this.context = context;
    this.live?.context.set(context);
  }

  public override get<T>(token: ProviderToken<T>, notFoundValue?: T, options?: InjectOptions): T {
    return (this.provide(token) as T | undefined) ?? this.parent.get(token, notFoundValue as T, options);
  }

  private provide(token: unknown): unknown {
    if (token === TanStackTableCellToken) return () => this.proxy().cell;

    if (token === TanStackTableToken) return () => this.proxy().table;

    if (token === readFlexContextToken()) return this.proxy();

    return undefined;
  }

  private proxy(): StaticCellContext {
    if (!this.live) {
      const context = signal(this.context);

      this.live = {
        context,
        proxy: new Proxy(this.context, { get: (_target, key): unknown => Reflect.get(context(), key) })
      };
    }

    return this.live.proxy;
  }
}
