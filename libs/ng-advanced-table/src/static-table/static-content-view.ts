import type { ComponentRef, EmbeddedViewRef, Injector, Type, ViewContainerRef } from '@angular/core';
import { ChangeDetectorRef, OutputEmitterRef, TemplateRef } from '@angular/core';

import { FlexRenderComponentInstance } from '@tanstack/angular-table';

import type { StaticCellContext } from './static-cell-injector';
import { StaticCellInjector } from './static-cell-injector';

/** What a cell callback last returned, on screen. `update` returns false when it needs another view. */
export type StaticContentView = {
  update(content: unknown, context: StaticCellContext): boolean;
};

type Listener = (value: unknown) => void;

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

class TemplateView implements StaticContentView {
  private readonly injector: StaticCellInjector;
  private readonly view: EmbeddedViewRef<{ $implicit: StaticCellContext }>;

  public constructor(
    container: ViewContainerRef,
    parent: Injector,
    private readonly template: TemplateRef<{ $implicit: StaticCellContext }>,
    context: StaticCellContext
  ) {
    this.injector = new StaticCellInjector(parent, context);
    this.view = container.createEmbeddedView(template, { $implicit: context }, { injector: this.injector });
  }

  public update(content: unknown, context: StaticCellContext): boolean {
    if (content !== this.template) return false;

    this.injector.setContext(context);
    this.view.context.$implicit = context;
    this.view.markForCheck();

    return true;
  }
}

class ComponentView implements StaticContentView {
  private readonly injector: StaticCellInjector;
  private readonly component: ComponentRef<unknown>;
  private readonly listeners = new Map<string, Listener | undefined>();
  private checker?: ChangeDetectorRef;

  public constructor(
    container: ViewContainerRef,
    parent: Injector,
    private content: FlexRenderComponentInstance,
    context: StaticCellContext
  ) {
    const { component, injector, directives, bindings } = content;

    this.injector = new StaticCellInjector(injector ?? parent, context);
    this.component = container.createComponent(component as Type<unknown>, {
      injector: this.injector,
      directives: directives as never,
      bindings: bindings as never
    });
    this.setInputs(content);
    this.setOutputs(content);
  }

  public update(content: unknown, context: StaticCellContext): boolean {
    const previous = this.content;
    const next = asComponent(content, context);

    if (next?.component !== previous.component || !Object.is(next.key, previous.key)) return false;

    this.injector.setContext(context);

    // A changed input marks the component. One with equal inputs, or a cached
    // definition, can still show mutable state that no input reveals.
    if (next === previous || !this.apply(next, previous)) this.check();

    return true;
  }

  /** Returns whether an input changed. */
  private apply(next: FlexRenderComponentInstance, previous: FlexRenderComponentInstance): boolean {
    this.content = next;
    this.setOutputs(next);

    return this.setInputs(next, previous.inputs);
  }

  /**
   * Check the host view for hooks and host bindings, then the component.
   * Marking it dirty would also mark its row and the table, and draw every
   * cell a second time.
   */
  private check(): void {
    this.checker ??= this.component.injector.get(ChangeDetectorRef);
    this.component.changeDetectorRef.detectChanges();
    this.checker.detectChanges();
  }

  private setInputs({ inputs, metadata }: FlexRenderComponentInstance, previous?: object): boolean {
    let changed = false;

    for (const key of Object.keys(inputs ?? {})) {
      const name = metadata.inputNames.get(key);

      if (name === undefined) continue;

      const value: unknown = Reflect.get(inputs as object, key);

      this.component.setInput(name, value);
      changed ||= !!previous && key in previous && !Object.is(Reflect.get(previous, key), value);
    }

    return changed;
  }

  private setOutputs({ outputs }: FlexRenderComponentInstance): void {
    if (!outputs && !this.listeners.size) return;

    const next = (outputs ?? {}) as Record<string, Listener | undefined>;

    for (const name of this.listeners.keys()) this.listeners.set(name, next[name]);

    for (const name of Object.keys(next)) {
      if (!this.listeners.has(name)) this.listen(name);

      this.listeners.set(name, next[name]);
    }
  }

  private listen(name: string): void {
    const output: unknown = Reflect.get(this.component.instance as object, name);

    if (output instanceof OutputEmitterRef) output.subscribe((value: unknown) => this.listeners.get(name)?.(value));
  }
}

export type StaticContentHost = {
  readonly container: ViewContainerRef;
  readonly injector: Injector;
  readonly text: TemplateRef<unknown>;
};

/** A projected `natTableCell` template or a `staticValueComponent`. */
export type ColumnContent = TemplateRef<unknown> | Type<unknown>;

/** Content that a column declares once for all of its cells. It is part of the cell's own template pass. */
export class ColumnContentView {
  private readonly component?: ComponentRef<unknown>;

  /** `value` is the context of a template, which the cell updates in place, or the input of a component. */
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
  { container, injector, text }: StaticContentHost,
  content: unknown,
  context: StaticCellContext
): StaticContentView | null => {
  if (content === null || content === undefined) return null;

  if (content instanceof TemplateRef)
    return new TemplateView(container, injector, content as TemplateRef<{ $implicit: StaticCellContext }>, context);

  const component = asComponent(content, context);

  return component ? new ComponentView(container, injector, component, context) : new TextView(container, text, content);
};
