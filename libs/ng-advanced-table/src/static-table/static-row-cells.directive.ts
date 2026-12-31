import type { TemplateRef } from '@angular/core';
import { Directive, ViewContainerRef, inject, input, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { StaticField } from './static-cell.type';
import { arrangeCells, renderCell, showCell, showContent } from './static-cells';
import type { StaticCell, StaticCellSource } from './static-row-cell';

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

  public show(template: TemplateRef<unknown>, context: object): void {
    if (!this.container.length) untracked(() => this.container.createEmbeddedView(template, context));
  }

  /** Shows a record in cells that Angular draws, and in those that the row copied before. */
  public bind<TData extends RowData>(
    record: Row<TData>,
    rowIndex: number,
    columns: readonly StaticField<TData>[],
    source: StaticCellSource
  ): void {
    const { container } = this;
    const { body, table, templates } = source;
    const row = record as unknown as Row;
    const fields = columns as unknown as readonly StaticField[];
    let planned = 0;

    arrangeCells(container, fields, body, table.isServer);

    for (let index = 0; index < fields.length; index++) {
      const cell = body.cells[index];
      const field = fields[index];
      const known = field.custom && !field.text ? undefined : body.values?.[planned++];

      cell.field = field;

      const isText = cell.update(row, rowIndex, source, known);
      const isSwitched = cell.isText !== isText && templates.text !== templates.rendered;

      cell.isText = isText;

      if (!cell.element || isSwitched) {
        untracked(() => {
          renderCell(container, index, source);
        });
      }

      showCell(cell, table);

      if (cell.text && templates.content) showContent(container, cell, templates.content);
    }
  }
}
