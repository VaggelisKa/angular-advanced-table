import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { untracked } from '@angular/core';

import { matchCells, placeCell, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { RowPlan, StaticField } from './static-cell.type';
import type { StaticCellSource, StaticCellTable, StaticRow } from './static-row-cell';
import { StaticCell } from './static-row-cell';

/** The cells that Angular drew for the rows of a plan to copy. */
const drawnCells = new WeakMap<RowPlan, readonly Element[]>();

const drawCells = (
  template: TemplateRef<unknown>,
  context: { readonly $implicit: object; readonly rowIndex: number; readonly body: Pick<StaticRow, 'cells' | 'values'> }
): readonly Element[] => {
  const view = template.createEmbeddedView(context);

  view.detectChanges();
  view.destroy();

  return context.body.cells.map(({ element }) => element as Element);
};

/** Keeps the cells of columns that move, and leaves new ones without an element. */
export const arrangeCells = (
  container: ViewContainerRef,
  fields: readonly StaticField[],
  body: StaticRow,
  isServer: boolean
): void => {
  const { cells } = body;

  let isArranged = fields.length === cells.length;

  // A loop, because this runs for every cell on each update.
  for (let index = 0; index < fields.length; index++) {
    const cell = cells[index];
    const field = fields[index];

    isArranged &&= cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader;
  }

  if (!cells.length) body.cells = fields.map((field) => new StaticCell(field));
  else if (!isArranged) {
    untracked(() => {
      const matched = matchCells(fields, cells, (field) => new StaticCell(field));

      for (const cell of matched.unused) cell.clear();

      placeCells(container, cells, matched.cells, isServer);
      body.cells = matched.cells;
    });
  }
};

/** Does for a copied cell what its template does for the others, and gives every cell the styles of its column. */
export const showCell = (cell: StaticCell, { scroll }: StaticCellTable): void => {
  const { field, isText, styled, text } = cell;
  const element = cell.element as HTMLElement;

  if (text) {
    const classes = isText ? field.classes : field.renderedClasses;
    // The template of a grid has spaces around the text.
    const space = scroll ? '' : ' ';
    const shownText = isText ? space + String(cell.value) + space : '';

    if (shownText !== cell.shownText) {
      cell.shownText = shownText;
      text.data = shownText;
    }

    if (classes !== cell.shownClasses) {
      cell.shownClasses = classes;
      element.className = classes;
    }

    if (!scroll && field.index !== styled?.index) element.setAttribute('aria-colindex', `${field.index + 1}`);
  }

  // A sort replaces the state of its column, and the cells need nothing else from that.
  if (styled?.style !== field.style || styled.state.rowActivationAttribute !== field.state.rowActivationAttribute) {
    styleCell(element, field, styled?.style);
  }

  cell.styled = field;
};

/** Shows the values of a row of text. Copying cells is faster than letting Angular draw every one. */
export const copyCells = (
  container: ViewContainerRef,
  row: object,
  rowIndex: number,
  plan: RowPlan,
  body: StaticRow,
  table: StaticCellTable & { readonly cells: TemplateRef<unknown> }
): void => {
  const fields = plan.fields as readonly StaticField[];
  let drawn = drawnCells.get(plan);

  if (!drawn) {
    drawn = untracked(() => drawCells(table.cells, { $implicit: row, rowIndex, body: { values: body.values, cells: [] } }));
    drawnCells.set(plan, drawn);
  }

  arrangeCells(container, fields, body, table.isServer);

  for (let index = 0; index < fields.length; index++) {
    const cell = body.cells[index];
    const field = fields[index];

    cell.field = field;
    cell.value = body.values?.[index];
    cell.isText = true;

    if (!cell.element) {
      cell.element = drawn[index].cloneNode(true) as HTMLElement;
      cell.text = cell.element.firstElementChild?.firstChild as Text;
      cell.shownClasses = field.classes;
      cell.styled = field;
      placeCell(container, body.cells, index);
    }

    showCell(cell, table);
  }
};

export const renderCell = (
  container: ViewContainerRef,
  index: number,
  { body: { cells }, table: { isServer, scroll }, templates }: StaticCellSource
): void => {
  const cell = cells[index];
  const kind = `${cell.isText ? 'text' : 'rendered'}${cell.field.state.rowHeader ? 'Header' : ''}` as const;
  const template = (cell.field.span ? templates.gap : undefined) ?? templates[kind];

  if (cell.element) scroll?.replaceCells();

  cell.clear();
  cell.view = container.createEmbeddedView(template, cell, isServer ? index : undefined);
  cell.element = cell.view.rootNodes[0] as HTMLElement;
  placeCell(container, cells, index);
};

/** Shows content in a copied cell or takes it out again. */
export const showContent = (container: ViewContainerRef, cell: StaticCell, content: TemplateRef<unknown>): void => {
  const { isText, tone, view } = cell;
  const element = cell.element as HTMLElement;

  if (isText && !view) return;

  if (tone) element.dataset['tone'] = tone;
  else delete element.dataset['tone'];

  untracked(() => {
    if (isText) {
      cell.view = undefined;
      view?.destroy();
    } else if (!view) {
      cell.view = container.createEmbeddedView(content, cell);
      element.firstElementChild?.append(...(cell.view.rootNodes as Node[]));
    }
  });
};
