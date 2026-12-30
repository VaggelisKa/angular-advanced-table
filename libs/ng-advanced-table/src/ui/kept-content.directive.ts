import { Directive } from '@angular/core';

import { FlexRenderComponentInstance } from '@tanstack/angular-table';

import { canContinueComponent } from '../utils/component-reuse.util';

type Callback = (context: never) => unknown;

/**
 * `flexRender` rebuilds its content when it gets another callback, which loses focus and drafts each
 * time that an app rebuilds its columns. So give it one callback that calls the current one.
 */
@Directive({ selector: 'ng-template[flexRender]', exportAs: 'natKeptContent' })
export class NatKeptContent {
  private callback?: Callback;
  private rendered?: { readonly callback?: Callback; readonly content: FlexRenderComponentInstance };
  private rebuilds = 0;

  /** A new callback must come with a new context, because only that makes `flexRender` call it. */
  public bind<T>(content: T): T {
    if (typeof content !== 'function') return content;

    this.callback = content as Callback;

    return this.render as T;
  }

  private readonly render = (context: never): unknown => {
    const { callback, rendered } = this;
    const content = callback?.(context);

    if (!(content instanceof FlexRenderComponentInstance)) return content;

    if (rendered && rendered.callback !== callback && !canContinueComponent(rendered.content, content)) this.rebuilds++;

    this.rendered = { callback, content };

    // The app can cache its content for several cells, so leave that object alone.
    return this.rebuilds
      ? (Object.create(content, { key: { value: JSON.stringify([this.rebuilds, content.key]) } }) as FlexRenderComponentInstance)
      : content;
  };
}
