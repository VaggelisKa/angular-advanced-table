import type { ComponentRef, Injector, Type, ViewContainerRef } from '@angular/core';
import { ChangeDetectorRef, OutputEmitterRef, TemplateRef } from '@angular/core';

import { FlexRenderComponentInstance } from '@tanstack/angular-table';

import type { StaticCellContext } from './static-cell-injector';
import { StaticCellInjector } from './static-cell-injector';

/** `update` returns false when it needs another view. */
export type StaticContentView = {
  update(content: unknown, context: StaticCellContext): boolean;
};

type Listener = (value: unknown) => void;

const unset = Symbol();

const asComponent = (content: unknown, context: StaticCellContext): FlexRenderComponentInstance | null => {
  if (content instanceof FlexRenderComponentInstance) return content as FlexRenderComponentInstance;

  // A bare component receives the context as its inputs.
  return typeof content === 'function' ? new FlexRenderComponentInstance(content as Type<unknown>, context as never) : null;
};

class ComponentView implements StaticContentView {
  private readonly injector: StaticCellInjector;
  private readonly component: ComponentRef<unknown>;
  private readonly key?: string | number;
  private listeners?: Map<string, Listener | undefined>;
  private checker?: ChangeDetectorRef;
  private value: unknown = unset;
  private values?: Map<string, unknown>;

  public constructor(host: StaticContentHost, content: FlexRenderComponentInstance, context: StaticCellContext) {
    this.key = content.key;
    this.injector = new StaticCellInjector(content.injector ?? host.injector, context);
    this.component = host.container.createComponent(content.component as Type<unknown>, {
      injector: this.injector,
      directives: content.directives as never,
      bindings: content.bindings as never
    });
    this.setInputs(content);

    if (content.outputs) this.setOutputs(content);
  }

  public update(content: unknown, context: StaticCellContext): boolean {
    const next = asComponent(content, context);

    if (next?.component !== this.component.componentType || !Object.is(next.key, this.key)) return false;

    this.injector.setContext(context);

    if (next.outputs || this.listeners) this.setOutputs(next);

    if (this.setInputs(next)) return true;

    // Equal inputs can still expose mutable state. Marking the component dirty would also
    // mark the row and table, drawing every cell a second time.
    this.checker ??= this.component.injector.get(ChangeDetectorRef);
    this.component.changeDetectorRef.detectChanges();
    this.checker.detectChanges();

    return true;
  }

  private setInputs({ inputs, metadata }: FlexRenderComponentInstance): boolean {
    if (!inputs) return false;

    if (metadata.inputNames.size > 1) this.values ??= new Map();

    let changed = false;

    for (const key of Object.keys(inputs)) {
      const name = metadata.inputNames.get(key);

      if (name === undefined) continue;

      const value: unknown = Reflect.get(inputs, key);

      // The previous definition may contain getters or share a mutable object with this one.
      if (this.values ? this.values.has(name) && Object.is(value, this.values.get(name)) : Object.is(value, this.value)) continue;

      this.component.setInput(name, value);

      if (this.values) this.values.set(name, value);
      else this.value = value;

      changed = true;
    }

    return changed;
  }

  private setOutputs({ outputs }: FlexRenderComponentInstance): void {
    this.listeners ??= new Map();
    const { listeners } = this;

    for (const name of listeners.keys()) listeners.set(name, undefined);

    if (!outputs) return;

    for (const name of Object.keys(outputs)) {
      if (listeners.has(name)) continue;

      const output: unknown = Reflect.get(this.component.instance as object, name);

      if (output instanceof OutputEmitterRef) {
        listeners.set(name, undefined);
        output.subscribe((value: unknown) => listeners.get(name)?.(value));
      }
    }

    // A published name can later resolve through a prototype or a non-enumerable property.
    for (const name of listeners.keys()) listeners.set(name, (outputs as Record<string, Listener | undefined>)[name]);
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

  const component = asComponent(content, context);

  if (component) return new ComponentView(host, component, context);

  const template = content instanceof TemplateRef ? (content as TemplateRef<unknown>) : null;
  const injector = template ? new StaticCellInjector(host.injector, context) : undefined;
  const view = host.container.createEmbeddedView(
    (template ?? host.text) as TemplateRef<{ $implicit: unknown }>,
    { $implicit: template ? context : content },
    { injector }
  );

  return {
    update(next, current): boolean {
      if (injector) {
        if (next !== template) return false;

        injector.setContext(current);
        view.context.$implicit = current;
        view.markForCheck();
      } else {
        if (next === null || next === undefined || typeof next === 'function') return false;

        if (next instanceof TemplateRef || next instanceof FlexRenderComponentInstance) return false;

        if (!Object.is(next, view.context.$implicit)) {
          view.context.$implicit = next;
          view.detectChanges();
        }
      }

      return true;
    }
  };
};
