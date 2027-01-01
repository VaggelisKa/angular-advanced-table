import type { Signal } from '@angular/core';
import { Directive, ElementRef, Renderer2, afterRenderEffect, inject, input } from '@angular/core';

import type { TableColumnRenderState } from '../common/column-render.type';
import { pinnedInset } from '../static-table/static-cell-style.util';

type NatTableResizeGuideGeometry = {
  readonly left: number;
  readonly offset: number;
};

// Logical insets: the start zone (`left` in the render state) sticks to the inline start, which is
// the right edge in RTL.
@Directive({
  selector: 'th[natTableHeaderCellLayout]',
  host: {
    '[style.inset-inline-start]': 'inset(state(), "left")',
    '[style.inset-inline-end]': 'inset(state(), "right")',
    '[style.width]': 'state()?.headerWidth',
    '[style.min-width]': 'state()?.headerMinWidth',
    '[style.max-width]': 'state()?.headerMaxWidth'
  }
})
export class NatTableHeaderCellLayout {
  public readonly state = input.required<TableColumnRenderState | undefined>({
    alias: 'natTableHeaderCellLayout'
  });

  protected readonly inset = pinnedInset;
}

@Directive({
  selector: '[natTableBodyCellLayout]',
  host: {
    '[style.--nat-table-cell-max-lines]': 'state()?.cellMaxLines',
    '[style.height]': 'state()?.cellHeight',
    '[style.inset-inline-start]': 'inset(state(), "left")',
    '[style.inset-inline-end]': 'inset(state(), "right")',
    '[style.width]': 'state()?.width',
    '[style.min-width]': 'state()?.minWidth',
    '[style.max-width]': 'state()?.maxWidth'
  }
})
export class NatTableBodyCellLayout {
  public readonly state = input.required<TableColumnRenderState | undefined>({
    alias: 'natTableBodyCellLayout'
  });

  protected readonly inset = pinnedInset;
}

@Directive({
  selector: '[natTableSize]',
  host: {
    '[style]': 'natTableSize()'
  }
})
export class NatTableSize {
  /** The width in pixels or CSS, or a style map for anything else. */
  public readonly natTableSize = input.required({
    transform: (size: number | string | Readonly<Record<string, string>> | null | undefined) => {
      if (typeof size === 'number') return { width: `${size}px` };

      return typeof size === 'string' ? { width: size } : size;
    }
  });
}

/**
 * Takes the geometry *signal* and applies it from an `afterRenderEffect`: reading it in the table
 * template or in host bindings would re-check every rendered row and cell on every pointer move.
 */
@Directive({
  selector: '[natTableResizeGuide]'
})
export class NatTableResizeGuide {
  public readonly guide = input.required<Signal<NatTableResizeGuideGeometry | null>>({
    alias: 'natTableResizeGuide'
  });

  public constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);

    afterRenderEffect({
      write: () => {
        const guide = this.guide()();

        if (guide === null) {
          renderer.setAttribute(element, 'hidden', '');

          return;
        }

        renderer.removeAttribute(element, 'hidden');
        renderer.setStyle(element, 'left', `${guide.left}px`);
        renderer.setStyle(element, 'transform', `translateX(${guide.offset}px)`);
      }
    });
  }
}
