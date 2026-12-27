import type { TemplateRef } from '@angular/core';
import { Directive, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import { matchCells, newViewIndex, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { StaticField } from './static-cell.type';
import type { StaticCellSource, StaticCellTemplates } from './static-row-cell';
import { StaticCell } from './static-row-cell';

type StaticCellViewContext = { $implicit: StaticCell };

@Directive({ selector: 'ng-template[natStaticCell]' })
export class NatStaticCell {
  public static ngTemplateContextGuard(_directive: NatStaticCell, _context: unknown): _context is StaticCellViewContext {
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
  private cells: StaticCell[] = [];

  public show(template: TemplateRef<unknown>, context: unknown): void {
    if (!this.container.length) untracked(() => this.container.createEmbeddedView(template, context));
  }

  public bind<TData extends RowData>(
    record: Row<TData>,
    rowIndex: number,
    columns: readonly StaticField<TData>[],
    source: StaticCellSource
  ): void {
    const row = record as unknown as Row;
    const fields = columns as unknown as readonly StaticField[];

    if (!this.cells.length) {
      this.cells = fields.map((field) => new StaticCell(field));
    } else if (
      fields.length !== this.cells.length ||
      this.cells.some(({ field }, index) => field.id !== fields[index].id || field.state.rowHeader !== fields[index].state.rowHeader)
    ) {
      untracked(() => this.arrange(fields));
    }

    const values = source.body.values;
    let slot = 0;

    for (let index = 0; index < this.cells.length; index++) {
      const cell = this.cells[index];
      const field = fields[index];

      cell.field = field;

      const isText = cell.update(row, rowIndex, source, field.custom ? undefined : values?.[slot++]);

      if (!cell.view || cell.isText !== isText) {
        cell.isText = isText;
        cell.styled = undefined;
        untracked(() => this.render(cell, index, source.templates));
      }

      const shown = cell.styled;

      if (
        (shown?.style ?? null) !== field.style ||
        (shown?.state.rowActivationAttribute ?? null) !== field.state.rowActivationAttribute
      ) {
        styleCell(cell.view?.rootNodes[0] as HTMLElement, field, shown?.style);
      }

      cell.styled = field;
    }
  }

  private arrange(fields: readonly StaticField[]): void {
    const { cells, unused } = matchCells(fields, this.cells, (field) => new StaticCell(field));

    for (const cell of unused) cell.clear();

    placeCells(this.container, this.cells, cells);
    this.cells = cells;
  }

  private render(cell: StaticCell, index: number, templates: StaticCellTemplates): void {
    const kind = cell.isText ? 'text' : 'rendered';
    const template = templates[cell.field.state.rowHeader ? (`${kind}Header` as const) : kind];

    if (cell.view) cell.clear();

    cell.view = this.container.createEmbeddedView(template, cell, newViewIndex(this.container, this.cells, index));
  }
}
