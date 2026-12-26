import { Directive, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import { matchCells, placeView } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { StaticField } from './static-cell.type';
import type { StaticCellSource, StaticCellTemplates } from './static-row-cell';
import { StaticCell } from './static-row-cell';

type StaticCellViewContext = { $implicit: StaticCell };

/** Types the templates of the cell elements. */
@Directive({ selector: 'ng-template[natStaticCell]' })
export class NatStaticCell {
  public static ngTemplateContextGuard(_directive: NatStaticCell, _context: unknown): _context is StaticCellViewContext {
    void _directive;
    void _context;

    return true;
  }
}

/**
 * Renders the cells of one row, each in a single view. An `@for` around an `@if`
 * for every kind of cell would add views and anchor nodes to each of them, and
 * one custom column would make all of its neighbors slow. Each row declares its
 * own templates: Angular lists the views that leave their declaration, and
 * destroying a view searches that list.
 */
@Directive({ selector: 'ng-template[natStaticRowCells]', exportAs: 'natStaticRowCells' })
export class NatStaticRowCells {
  /** Runs `bind` in the template pass without an extra node. */
  public readonly natStaticRowCells = input<unknown>();

  private readonly container = inject(ViewContainerRef);
  private readonly table = inject(NatTableState).table;
  private cells: StaticCell[] = [];

  public bind<TData extends RowData>(
    record: Row<TData>,
    rowIndex: number,
    columns: readonly StaticField<TData>[],
    source: StaticCellSource
  ): void {
    const row = record as unknown as Row;
    const fields = columns as unknown as readonly StaticField[];

    const isArranged =
      fields.length === this.cells.length &&
      this.cells.every(({ field }, index) => field.id === fields[index].id && field.state.rowHeader === fields[index].state.rowHeader);

    if (!isArranged) {
      untracked(() => this.arrange(fields, source.templates));
    }

    for (const [index, cell] of this.cells.entries()) {
      const field = fields[index];

      cell.field = field;

      const isText = cell.update(row, rowIndex, source);

      if (!cell.view || cell.isText !== isText) {
        cell.isText = isText;
        cell.styled = undefined;
        untracked(() => this.render(cell, index));
      }

      if (cell.styled?.style !== field.style || cell.styled.state !== field.state) {
        styleCell(cell.view?.rootNodes[0] as HTMLElement, field, cell.styled?.style);
      }

      cell.styled = field;
    }
  }

  /** Matches the views to the columns. New cells have no view yet. */
  private arrange(fields: readonly StaticField[], templates: StaticCellTemplates): void {
    const { cells, unused } = matchCells(fields, this.cells, (field) => new StaticCell(field, templates, this.table));

    for (const { view } of unused) view?.destroy();

    this.cells = cells;
    let index = 0;

    for (const { view } of cells) {
      if (view) placeView(this.container, view, index++);
    }
  }

  private render(cell: StaticCell, index: number): void {
    const kind = cell.isText ? 'text' : 'rendered';
    const template = cell.templates[cell.field.state.rowHeader ? (`${kind}Header` as const) : kind];

    cell.view?.destroy();
    cell.view = this.container.createEmbeddedView(template, { $implicit: cell }, { index });
  }
}
