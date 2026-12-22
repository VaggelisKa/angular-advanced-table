import { DestroyRef, Directive, ElementRef, Renderer2, afterNextRender, inject, input } from '@angular/core';

/**
 * A plain table may have no focusable descendants. Give keyboard users a
 * scroll target only while the region overflows. Observe both boxes once:
 * resizing the viewport or a column can change that without changing the other.
 */
@Directive({ selector: '[natStaticScrollRegion]' })
export class NatStaticScrollRegion {
  public readonly natStaticScrollRegion = input.required<HTMLTableElement>();

  public constructor() {
    const region = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;

      const table = this.natStaticScrollRegion();
      let focusable = false;

      // Update the wrapper directly so the first observation does not schedule
      // another pass through every cell in the table.
      const observer = new ResizeObserver(() => {
        const overflow = region.scrollWidth > region.clientWidth || region.scrollHeight > region.clientHeight;

        if (focusable === overflow) return;

        focusable = overflow;

        if (overflow) {
          renderer.setAttribute(region, 'role', 'group');
          renderer.setAttribute(region, 'aria-labelledby', table.id);
          renderer.setAttribute(region, 'tabindex', '0');
        } else {
          renderer.removeAttribute(region, 'tabindex');
          renderer.removeAttribute(region, 'aria-labelledby');
          renderer.removeAttribute(region, 'role');
        }
      });

      observer.observe(region);
      observer.observe(table);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
