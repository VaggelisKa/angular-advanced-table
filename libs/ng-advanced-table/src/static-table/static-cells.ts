import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import { placeCell, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { StaticField } from './static-cell.type';
import { failedValue } from './static-cell.util';
import type { StaticCellSource, StaticCellTable, StaticRow } from './static-row-cell';
import { StaticCell } from './static-row-cell';

/** Keeps the cells of columns that move, and leaves new ones without an element. */
const arrangeCells = (container: ViewContainerRef, fields: readonly StaticField[], body: StaticRow, isServer: boolean): void => {
  const { cells } = body;

  let isArranged = fields.length === cells.length;

  // A loop, because this runs for every cell on each update.
  for (let index = 0; index < fields.length; index++) {
    const cell = cells[index];
    const field = fields[index];

    isArranged &&= cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader;
  }

  if (isArranged) return;

  untracked(() => {
    const unused = new Set(cells);
    const arranged = fields.map((field) => {
      for (const cell of unused) {
        // A row header is another element.
        if (cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader) {
          unused.delete(cell);

          return cell;
        }
      }

      return new StaticCell(field);
    });

    for (const cell of unused) cell.clear();

    placeCells(container, cells, arranged, isServer);
    body.cells = arranged;
  });
};

/** Does for a copied cell what its template does for the others, and gives every cell the styles of its column. */
const showCell = (cell: StaticCell, { scroll }: StaticCellTable): void => {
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

export const bindCells = (
  container: ViewContainerRef,
  row: Row,
  rowIndex: number,
  fields: readonly StaticField[],
  source: StaticCellSource
): void => {
  const { body, content, drawn, gap, table, templates } = source;
  const { isServer, scroll } = table;
  let planned = 0;

  arrangeCells(container, fields, body, isServer);

  for (let index = 0; index < fields.length; index++) {
    const cell = body.cells[index];
    const field = fields[index];
    const known = field.custom && !field.text ? undefined : body.values?.[planned++];

    cell.field = field;
    cell.row = row;
    cell.body = body;
    cell.tone = null;
    cell.failed = known === failedValue;

    // Not in `update`, because that would be one more call for every cell of text.
    if (known !== undefined) cell.value = known;

    const isText = known === undefined ? cell.update(rowIndex, source) : !field.component;
    const isSwitched = cell.isText !== isText && !content;

    cell.isText = isText;

    if (!cell.element || isSwitched) {
      if (drawn) {
        cell.element = drawn[index].cloneNode(true) as HTMLElement;
        cell.text = cell.element.firstElementChild?.firstChild as Text;
        cell.shownClasses = field.classes;
        cell.styled = field;
      } else {
        const template = field.span ? gap : templates?.[(isText ? 0 : 2) + (field.state.rowHeader ? 1 : 0)];

        untracked(() => {
          if (cell.element) scroll?.replaceCells();

          cell.clear();
          cell.view = container.createEmbeddedView(template as TemplateRef<unknown>, cell, isServer ? index : undefined);
          cell.element = cell.view.rootNodes[0] as HTMLElement;
        });
      }

      placeCell(container, body.cells, index);
    }

    showCell(cell, table);

    if (cell.text && content) showContent(container, cell, content);
  }
};
