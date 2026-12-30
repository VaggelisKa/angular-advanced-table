import { computed } from '@angular/core';
import type { Signal, TemplateRef } from '@angular/core';

/** `null` while the app declares no such template. */
export const readTemplateRef = <TContext>(
  template: Signal<{ readonly templateRef: TemplateRef<unknown> } | undefined>
): Signal<TemplateRef<TContext> | null> => computed(() => (template()?.templateRef ?? null) as TemplateRef<TContext> | null);
