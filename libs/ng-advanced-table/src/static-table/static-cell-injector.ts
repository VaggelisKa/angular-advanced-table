import type { InjectOptions, ProviderToken, WritableSignal } from '@angular/core';
import { Injector, runInInjectionContext, signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';
import { TanStackTableCellToken, TanStackTableToken, injectFlexRenderContext } from '@tanstack/angular-table';

import type { CellContext } from '../common/table-features.type';

export type StaticCellContext = CellContext<RowData>;

let flexContextToken: unknown;

/** TanStack does not export this token, so learn it from the function that injects it. */
const readFlexContextToken = (): unknown =>
  runInInjectionContext({ get: (token: unknown) => token } as unknown as Injector, injectFlexRenderContext);

/** The reactive context is only built for the few components that inject it. */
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
    if (token === TanStackTableCellToken) return (() => this.proxy().cell) as T;

    if (token === TanStackTableToken) return (() => this.proxy().table) as T;

    if (token === (flexContextToken ??= readFlexContextToken())) return this.proxy() as T;

    return this.parent.get(token, notFoundValue as T, options);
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
