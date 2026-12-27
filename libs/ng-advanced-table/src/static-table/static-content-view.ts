import type { ComponentRef, EmbeddedViewRef, Injector, Type, ViewContainerRef } from '@angular/core';
import { ChangeDetectorRef, OutputEmitterRef, TemplateRef } from '@angular/core';

import { FlexRenderComponentInstance } from '@tanstack/angular-table';

import type { StaticCellContext } from './static-cell-injector';
import { StaticCellInjector } from './static-cell-injector';

/** `update` returns false when it needs another view. */
export type StaticContentView = {
  update(content: unknown, context: StaticCellContext): boolean;
};

type Listener = (value: unknown) => void;

const unset = Symbol('unset');

const asComponent = (content: unknown, context: StaticCellContext): FlexRenderComponentInstance | null => {
  if (content instanceof FlexRenderComponentInstance) return content as FlexRenderComponentInstance;

  // A bare component receives the context as its inputs.
  return typeof content === 'function' ? new FlexRenderComponentInstance(content as Type<unknown>, context as never) : null;
};

class TextView implements StaticContentView {
  private readonly view: EmbeddedViewRef<{ $implicit: unknown }>;

  public constructor(container: ViewContainerRef, template: TemplateRef<unknown>, content: unknown) {
    this.view = container.createEmbeddedView(template as TemplateRef<{ $implicit: unknown }>, { $implicit: content });
  }

  public update(content: unknown): boolean {
    if (content === null || content === undefined || typeof content === 'function') return false;

    if (content instanceof TemplateRef || content instanceof FlexRenderComponentInstance) return false;

    if (!Object.is(content, this.view.context.$implicit)) {
      this.view.context.$implicit = content;
      this.view.detectChanges();
    }

    return true;
  }
}

class TemplateView extends StaticCellInjector implements StaticContentView {
  private readonly view: EmbeddedViewRef<{ $implicit: StaticCellContext }>;

  public constructor(
    container: ViewContainerRef,
    parent: Injector,
    private readonly template: TemplateRef<{ $implicit: StaticCellContext }>,
    context: StaticCellContext
  ) {
    super(parent, context);
    this.view = container.createEmbeddedView(template, { $implicit: context }, { injector: this });
  }

  public update(content: unknown, context: StaticCellContext): boolean {
    if (content !== this.template) return false;

    this.setContext(context);
    this.view.context.$implicit = context;
    this.view.markForCheck();

    return true;
  }
}

class ComponentView extends StaticCellInjector implements StaticContentView {
  private readonly component: ComponentRef<unknown>;
  private listeners?: Map<string, Listener | undefined>;
  private checker?: ChangeDetectorRef;
  private firstName?: string;
  private firstValue: unknown = unset;
  private otherInputs?: Map<string, unknown>;

  public constructor(
    host: StaticContentHost,
    private content: FlexRenderComponentInstance,
    context: StaticCellContext
  ) {
    super(content.injector ?? host.injector, context);

    this.component = host.container.createComponent(content.component as Type<unknown>, {
      injector: this,
      directives: content.directives as never,
      bindings: content.bindings as never
    });
    this.setInputs(content);

    if (content.outputs) this.setOutputs(content);
  }

  public update(content: unknown, context: StaticCellContext): boolean {
    const previous = this.content;
    const next = asComponent(content, context);

    if (next?.component !== previous.component || !Object.is(next.key, previous.key)) return false;

    this.setContext(context);

    if (next !== previous) {
      this.content = next;

      if (next.outputs || this.listeners) this.setOutputs(next);

      if (this.setInputs(next)) return true;
    }

    // Equal inputs can still expose mutable state. Marking the component dirty would also
    // mark the row and table, drawing every cell a second time.
    this.checker ??= this.component.injector.get(ChangeDetectorRef);
    this.component.changeDetectorRef.detectChanges();
    this.checker.detectChanges();

    return true;
  }

  private setInputs({ inputs, metadata }: FlexRenderComponentInstance): boolean {
    let changed = false;

    for (const key of Object.keys(inputs ?? {})) {
      const name = metadata.inputNames.get(key);

      if (name === undefined) continue;

      const value: unknown = Reflect.get(inputs as object, key);

      // The previous definition may contain getters or share a mutable object with this one.
      this.firstName ??= name;

      if (name === this.firstName) {
        if (Object.is(value, this.firstValue)) continue;

        this.component.setInput(name, value);
        this.firstValue = value;
      } else {
        this.otherInputs ??= new Map();

        if (this.otherInputs.has(name) && Object.is(value, this.otherInputs.get(name))) continue;

        this.component.setInput(name, value);
        this.otherInputs.set(name, value);
      }

      changed = true;
    }

    return changed;
  }

  private setOutputs({ outputs }: FlexRenderComponentInstance): void {
    this.listeners ??= new Map();
    const { listeners } = this;
    const next = (outputs ?? {}) as Record<string, Listener | undefined>;

    for (const name of listeners.keys()) listeners.set(name, next[name]);

    for (const name of Object.keys(next)) {
      if (listeners.has(name)) continue;

      const output: unknown = Reflect.get(this.component.instance as object, name);

      if (output instanceof OutputEmitterRef) output.subscribe((value: unknown) => listeners.get(name)?.(value));

      listeners.set(name, next[name]);
    }
  }
}

export type StaticContentHost = {
  readonly container: ViewContainerRef;
  readonly injector: Injector;
  readonly text: TemplateRef<unknown>;
};

export type ColumnContent = TemplateRef<unknown> | Type<unknown>;

export class ColumnContentView {
  private readonly component?: ComponentRef<unknown>;

  public constructor(
    { container, injector }: StaticContentHost,
    public readonly source: ColumnContent,
    value: unknown
  ) {
    if (source instanceof TemplateRef) container.createEmbeddedView(source, value, { injector });
    else this.component = container.createComponent(source);

    this.update(value);
  }

  public update(value: unknown): void {
    this.component?.setInput('value', value);
  }
}

export const createStaticContentView = (
  host: StaticContentHost,
  content: unknown,
  context: StaticCellContext
): StaticContentView | null => {
  if (content === null || content === undefined) return null;

  if (content instanceof TemplateRef)
    return new TemplateView(host.container, host.injector, content as TemplateRef<{ $implicit: StaticCellContext }>, context);

  const component = asComponent(content, context);

  return component ? new ComponentView(host, component, context) : new TextView(host.container, host.text, content);
};
