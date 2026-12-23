import type { Signal } from '@angular/core';
import { Renderer2, afterRenderEffect, inject } from '@angular/core';

type RegionName = { label: string | null; labelledBy: string | null };
type Measure = () => (() => void) | undefined;

// Share one size watch across mounted tables. Even a fitting table can grow
// or its parent shrink without an Angular render or a window resize.
const measurements = new WeakMap<Element, Measure>();
let observer: ResizeObserver | undefined;
let tables = 0;

const canScroll = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';

function hasScrollableOverflow(region: HTMLElement): boolean {
  const horizontal = region.scrollWidth > region.clientWidth;
  const vertical = region.scrollHeight > region.clientHeight;

  if (!horizontal && !vertical) return false;

  // A clipped or visible axis can have a large scroll extent but ignore keys.
  const { overflowX, overflowY } = getComputedStyle(region);

  return (horizontal && canScroll(overflowX)) || (vertical && canScroll(overflowY));
}

function updateTabStop(region: HTMLElement, renderer: Renderer2, overflowing: boolean): (() => void) | undefined {
  if (overflowing) {
    renderer.setAttribute(region, 'tabindex', '0');

    return undefined;
  }

  if (region.ownerDocument.activeElement !== region && !region.matches(':focus')) {
    renderer.removeAttribute(region, 'tabindex');

    return undefined;
  }

  // Removing tabindex from the active element drops focus to the document.
  // Leave the tab sequence immediately, then clear the attribute on exit.
  renderer.setAttribute(region, 'tabindex', '-1');
  const stop = renderer.listen(region, 'blur', () => {
    stop();
    renderer.removeAttribute(region, 'tabindex');
  });

  return stop;
}

function writeName(renderer: Renderer2, region: HTMLElement, name: RegionName | null): void {
  const attributes = {
    role: name?.label || name?.labelledBy ? 'region' : null,
    'aria-label': name?.label,
    'aria-labelledby': name?.labelledBy
  };

  for (const [key, value] of Object.entries(attributes)) {
    if (value) renderer.setAttribute(region, key, value);
    else renderer.removeAttribute(region, key);
  }
}

function themeParent(element: Element): Element | null {
  const parent = element.assignedSlot ?? element.parentElement;

  if (parent) return parent;

  const root = element.getRootNode();

  return root instanceof ShadowRoot ? root.host : null;
}

function watchOverflowStyles(region: HTMLElement, sizes: ResizeObserver): MutationObserver {
  // Changing an inherited overflow token need not resize either box. Reset
  // just this target so the next layout delivers a fresh measurement through
  // the shared read/write batch, without forcing layout inside a microtask.
  const styles = new MutationObserver(() => {
    sizes.unobserve(region);
    sizes.observe(region);
  });

  // Tokens can come from a wrapper outside the surface or the document root.
  // Subscribe only on the inheritance path, never on a subtree or its cells.
  const options = { attributeFilter: ['class', 'style', 'data-theme'] };

  for (let node: Element | null = region; node; node = themeParent(node)) {
    styles.observe(node, options);
  }

  return styles;
}

function watchOverflow(region: HTMLElement, table: HTMLTableElement, measure: Measure): () => void {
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
  const styles = watchOverflowStyles(region, observer);

  return () => {
    styles.disconnect();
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

// Keep size subscriptions stable when a label changes. Writing only to the
// wrapper avoids another Angular check of the table's rows and cells.
export function observeTableOverflow(container: Signal<HTMLElement | null>, readName: () => RegionName): void {
  const renderer = inject(Renderer2);
  let active: HTMLElement | undefined;

  afterRenderEffect({
    write: () => {
      const name = readName();

      if (active) writeName(renderer, active, name);
    }
  });

  afterRenderEffect({
    read: (onCleanup) => {
      const region = container();
      const table = region?.querySelector('table');

      if (!region || !table || typeof ResizeObserver === 'undefined') return;

      let stopBlur: (() => void) | undefined;
      const stopWatching = watchOverflow(region, table, () => {
        const next = hasScrollableOverflow(region);

        if (next === (active === region)) return undefined;

        return (): void => {
          active = next ? region : undefined;
          stopBlur?.();
          stopBlur = updateTabStop(region, renderer, next);
          writeName(renderer, region, next ? readName() : null);
        };
      });

      onCleanup(() => {
        active = undefined;
        stopWatching();
        stopBlur?.();
      });
    }
  });
}
