import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import { matchCells, placeCell, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { RowPlan, StaticField } from './static-cell.type';
import type { StaticCellSource, StaticCellTable, StaticRow } from './static-row-cell';
import { StaticCell } from './static-row-cell';

/** The cells that Angular drew for the rows of a plan to copy. */
const drawnCells = new WeakMap<RowPlan, readonly Element[]>();

const drawCells = (template: TemplateRef<unknown>, row: object, rowIndex: number, values: StaticRow['values']): readonly Element[] => {
  const view = template.createEmbeddedView({ $implicit: row, rowIndex, body: { values, cells: [] } });

  view.detectChanges();

  const cells = view.rootNodes.filter((node: Node): node is Element => 'tagName' in node);

  view.destroy();

  return cells;
};

/** Keeps the cells of columns that move, and leaves new ones without an element. */
const arrangeCells = (container: ViewContainerRef, fields: readonly StaticField[], body: StaticRow, isServer: boolean): void => {
  const { cells } = body;

  if (!cells.length) {
    body.cells = fields.map((field) => new StaticCell(field));

    return;
  }

  const isArranged =
    fields.length === cells.length &&
    cells.every(({ field }, index) => field.id === fields[index].id && field.state.rowHeader === fields[index].state.rowHeader);

  if (isArranged) return;

  untracked(() => {
    const matched = matchCells(fields, cells, (field) => new StaticCell(field));

    for (const cell of matched.unused) cell.clear();

    placeCells(container, cells, matched.cells, isServer);
    body.cells = matched.cells;
  });
};

const styleField = (cell: StaticCell, field: StaticField): void => {
  const { element, styled } = cell;

  // A sort replaces the state of its column, and the cells need nothing else from that.
  if (styled?.style !== field.style || styled.state.rowActivationAttribute !== field.state.rowActivationAttribute) {
    styleCell(element as HTMLElement, field, styled?.style);
  }

  cell.styled = field;
};

/** Does for a copied cell what its template does for the others. */
const showCopy = (cell: StaticCell, text: Text, isGrid: boolean): void => {
  const { field, isText, styled } = cell;
  const element = cell.element as HTMLElement;
  const classes = isText ? field.classes : field.renderedClasses;
  // The template of a grid has spaces around the text.
  const space = isGrid ? ' ' : '';
  const shownText = isText ? space + String(cell.value) + space : '';

  if (shownText !== cell.shownText) {
    cell.shownText = shownText;
    text.data = shownText;
  }

  if (classes !== cell.shownClasses) {
    cell.shownClasses = classes;
    element.className = classes;
  }

  if (isGrid && field.index !== styled?.index) element.setAttribute('aria-colindex', `${field.index + 1}`);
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
  const isGrid = !table.scroll;
  let drawn = drawnCells.get(plan);

  if (!drawn) {
    drawn = untracked(() => drawCells(table.cells, row, rowIndex, body.values));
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

    showCopy(cell, cell.text as Text, isGrid);
    styleField(cell, field);
  }
};

const renderCell = (
  container: ViewContainerRef,
  index: number,
  { body: { cells }, table: { isServer, scroll }, templates }: StaticCellSource
): void => {
  const cell = cells[index];
  const kind = `${cell.isText ? 'text' : 'rendered'}${cell.field.state.rowHeader ? 'Header' : ''}` as const;
  const template = cell.field.span ? templates.gap : undefined;

  if (cell.element) scroll?.replaceCells();

  cell.clear();
  cell.view = container.createEmbeddedView(template ?? templates[kind], cell, isServer ? index : undefined);
  cell.element = cell.view.rootNodes[0] as HTMLElement;
  placeCell(container, cells, index);
};

/** Shows content in a copied cell or takes it out again. */
const showContent = (container: ViewContainerRef, cell: StaticCell, content: TemplateRef<unknown>): void => {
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

/** Shows a record in cells that Angular draws, and in those that the row copied before. */
export const bindCells = (
  container: ViewContainerRef,
  row: Row,
  rowIndex: number,
  fields: readonly StaticField[],
  source: StaticCellSource
): void => {
  const { body, table, templates } = source;
  const isGrid = !table.scroll;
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

    if (cell.text) {
      showCopy(cell, cell.text, isGrid);

      if (templates.content) showContent(container, cell, templates.content);
    }

    styleField(cell, field);
  }
};
