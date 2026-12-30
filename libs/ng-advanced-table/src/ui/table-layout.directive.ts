import type { OnChanges, Signal } from '@angular/core';
import { Directive, ElementRef, Renderer2, afterRenderEffect, inject, input } from '@angular/core';

import type { TableColumnRenderState } from '../common/column-render.type';

type NatTableResizeGuideGeometry = {
  readonly left: number;
  readonly offset: number;
};

// Logical insets: the start zone (`left` in the render state) sticks to the inline start, which is
// the right edge in RTL.
@Directive({
  selector: 'th[natTableHeaderCellLayout]',
  host: {
    '[style.inset-inline-start.px]': 'state()?.left',
    '[style.inset-inline-end.px]': 'state()?.right',
    '[style.width]': 'state()?.headerWidth',
    '[style.min-width]': 'state()?.headerMinWidth',
    '[style.max-width]': 'state()?.headerMaxWidth'
  }
})
export class NatTableHeaderCellLayout {
  public readonly state = input.required<TableColumnRenderState | undefined>({
    alias: 'natTableHeaderCellLayout'
  });
}

@Directive({
  selector: '[natTableBodyCellLayout]',
  host: {
    '[style.--nat-table-cell-max-lines]': 'state()?.cellMaxLines',
    '[style.height]': 'state()?.cellHeight',
    '[style.inset-inline-start.px]': 'state()?.left',
    '[style.inset-inline-end.px]': 'state()?.right',
    '[style.width]': 'state()?.width',
    '[style.min-width]': 'state()?.minWidth',
    '[style.max-width]': 'state()?.maxWidth'
  }
})
export class NatTableBodyCellLayout {
  public readonly state = input.required<TableColumnRenderState | undefined>({
    alias: 'natTableBodyCellLayout'
  });
}

// Hydration writes `[attr.dir]` again, and Chromium then styles every cell again for the same value.
@Directive({
  selector: '[natDir]'
})
export class NatDir implements OnChanges {
  public readonly natDir = input.required<'ltr' | 'rtl'>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);

  public ngOnChanges(): void {
    if (this.host.getAttribute('dir') !== this.natDir()) this.renderer.setAttribute(this.host, 'dir', this.natDir());
  }
}

@Directive({
  selector: '[natTablePxWidth]',
  host: {
    '[style.width.px]': 'natTablePxWidth()'
  }
})
export class NatTablePxWidth {
  public readonly natTablePxWidth = input.required<number | null | undefined>();
}

@Directive({
  selector: '[natTablePxHeight]',
  host: {
    '[style.height.px]': 'natTablePxHeight()'
  }
})
export class NatTablePxHeight {
  public readonly natTablePxHeight = input.required<number | null | undefined>();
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
