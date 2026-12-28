import type { GridCell } from '@angular/aria/grid';
import { GRID_CELL } from '@angular/aria/grid';
import { _IdGenerator } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import type { Signal } from '@angular/core';
import { Directive, ElementRef, Injector, computed, inject, signal } from '@angular/core';

import { NatGridFocus } from './grid-focus.directive';

/** `ngGridCellWidget` also needs four members of this private part, in every `@angular/aria` that we support. */
const PATTERN = '_pattern' satisfies keyof GridCell;

type Pattern = Pick<GridCell[typeof PATTERN], 'active' | 'disabled' | 'widget' | 'widgetTabIndex'>;

type CellContext = {
  readonly [K in Exclude<keyof GridCell, typeof PATTERN | `ng${string}`>]: GridCell[K] extends () => infer V ? Signal<V> : GridCell[K];
} & { readonly [PATTERN]: Pattern };

const createCellContext = (): CellContext => {
  const { parentElement } = inject<ElementRef<Comment>>(ElementRef).nativeElement;
  const element = parentElement?.closest<HTMLElement>('td, th') as HTMLElement;
  const { activeCell } = inject(NatGridFocus);
  const active = computed(() => activeCell() === element);

  element.id ||= inject(_IdGenerator).getId('ng-grid-cell-', true);

  return {
    element,
    active,
    textDirection: inject(Directionality).valueSignal,
    id: signal(element.id),
    role: signal(element.getAttribute('role') as 'gridcell'),
    rowSpan: signal(1),
    colSpan: signal(1),
    rowIndex: signal(undefined),
    colIndex: signal(undefined),
    tabindex: signal(undefined),
    disabled: signal(false),
    selected: signal(false),
    selectable: signal(true),
    [PATTERN]: { active, disabled: () => false, widget: () => undefined, widgetTabIndex: () => (active() ? 0 : -1) }
  };
};

/** Lets `ngGridCellWidget` work in a cell. The provider only runs for content that asks for it. */
@Directive({
  selector: '[natGridCellContent]',
  exportAs: 'natGridCellContent',
  providers: [{ provide: GRID_CELL, useFactory: createCellContext }]
})
export class NatGridCellContent {
  /** For a cell template, which is declared outside of the cell. */
  public readonly injector = inject(Injector);
}
