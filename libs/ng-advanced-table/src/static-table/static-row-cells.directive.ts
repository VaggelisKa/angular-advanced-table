import { Directive, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { StaticField } from './static-cell.type';
import { bindCells } from './static-cells';
import type { RowContent, StaticCell, StaticCellSource, StaticRow } from './static-row-cell';
import { drawContent } from './static-row-cell';

@Directive({ selector: 'ng-template[natStaticCell]' })
export class NatStaticCell {
  public static ngTemplateContextGuard(_directive: NatStaticCell, _context: unknown): _context is StaticCell {
    void _directive;
    void _context;

    return true;
  }
}

/**
 * Each cell is a single view: an `@for` around an `@if` for every kind of cell would add views and
 * anchor nodes to each of them.
 * Each row declares its own templates, because destroying a view searches the list of views of its
 * declaration.
 */
@Directive({ selector: 'ng-template[natStaticRowCells]', exportAs: 'natStaticRowCells' })
export class NatStaticRowCells {
  /** Runs `bind` in the template pass without an extra node. */
  public readonly natStaticRowCells = input<unknown>();

  private readonly container = inject(ViewContainerRef);

  public show(content: RowContent, body: StaticRow): void {
    if (!this.container.length) untracked(() => drawContent(content, this.container, body));
  }

  /** Shows a record in cells that Angular draws, and in those that the row copied before. */
  public bind<TData extends RowData>(columns: readonly StaticField<TData>[], source: StaticCellSource): void {
    bindCells(this.container, columns as unknown as readonly StaticField[], source);
  }
}
