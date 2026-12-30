import type { FlexRenderComponentInstance } from '@tanstack/angular-table';

/**
 * Whether the component that one callback returned can go on as what its replacement returns. The
 * injector, bindings and directives only apply to a new component, and an input that is left out
 * would keep its old value.
 */
export const canContinueComponent = (previous: FlexRenderComponentInstance, next: FlexRenderComponentInstance): boolean =>
  previous.injector === next.injector &&
  previous.bindings === next.bindings &&
  previous.directives === next.directives &&
  Object.keys(previous.inputs ?? {}).every((name) => name in (next.inputs ?? {}));
