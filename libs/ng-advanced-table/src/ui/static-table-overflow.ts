import type { Renderer2 } from '@angular/core';

// Share one size watch across mounted tables. Even a fitting table can grow
// or its parent shrink without an Angular render or a window resize.
const measurements = new WeakMap<Element, () => (() => void) | undefined>();
let observer: ResizeObserver | undefined;
let tables = 0;

export function observeTableOverflow(
  region: HTMLElement,
  table: HTMLTableElement,
  renderer: Renderer2,
  accessibleName: { label: string | null; labelledBy: string | null }
): () => void {
  let overflowing: boolean | undefined;
  const measure = (): (() => void) | undefined => {
    const next = region.scrollWidth > region.clientWidth || region.scrollHeight > region.clientHeight;

    if (overflowing === next) return undefined;
    overflowing = next;

    return () => {
      const { label, labelledBy } = accessibleName;

      // Updating just the wrapper avoids another check of every row and cell.
      const attributes = {
        tabindex: '0',
        role: label || labelledBy ? 'region' : null,
        'aria-label': label,
        'aria-labelledby': labelledBy
      };

      for (const [name, value] of Object.entries(attributes)) {
        if (next && value) renderer.setAttribute(region, name, value);
        else renderer.removeAttribute(region, name);
      }
    };
  };

  observer ??= new ResizeObserver((entries) => {
    // A single delivery can contain both the table and its scrollport.
    const pending = new Set(entries.map((entry) => measurements.get(entry.target)));

    const writes = Array.from(pending, (read) => read?.());

    for (const write of writes) write?.();
  });
  tables++;
  measurements.set(region, measure);
  measurements.set(table, measure);
  observer.observe(region);
  observer.observe(table);

  return () => {
    measurements.delete(region);
    measurements.delete(table);
    observer?.unobserve(region);
    observer?.unobserve(table);

    if (--tables === 0) {
      observer?.disconnect();
      observer = undefined;
    }
  };
}
