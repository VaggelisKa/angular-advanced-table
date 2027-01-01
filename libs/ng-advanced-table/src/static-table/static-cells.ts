import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import { placeCell, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { StaticField } from './static-cell.type';
import { failedValue } from './static-cell.util';
import type { StaticCellSource, StaticCellTable } from './static-row-cell';
import { StaticCell } from './static-row-cell';

/** Keeps the cells of columns that move. New ones only have an element if the row copies them. */
const arrangeCells = (container: ViewContainerRef, fields: readonly StaticField[], { body, drawn, table }: StaticCellSource): void => {
  const { cells, fixed } = body;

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
    const arranged = fields.map((field, index) => {
      const side = fixed && index < fixed.leading.length ? 0 : 2;
      const group = field.state.rowHeader ? 1 : side;

      for (const cell of unused) {
        if (cell.field.id === field.id && cell.group === group) {
          unused.delete(cell);

          return cell;
        }
      }

      const cell = new StaticCell(field, group);

      if (drawn) {
        cell.element = drawn[index].cloneNode(true) as HTMLElement;
        cell.text = cell.element.firstElementChild?.firstChild as Text;
        cell.anchor = cell.text.nextSibling as Comment | null;
        cell.shownClasses = field.classes;
        cell.styled = field;
        cell.isText = true;
      }

      return cell;
    });

    let end = container.element.nativeElement as ChildNode;

    for (let group = 2; fixed && group >= 0; group--) {
      const inGroup = (cell: StaticCell): boolean => cell.group === group;

      end = placeCells(end, cells.filter(inGroup), arranged.filter(inGroup), true);
    }

    for (const cell of unused) cell.clear();

    // Hydration reads the cells in the order of their views. The server plays no animations.
    if (table.isServer) for (const { view } of arranged) view && container.insert(view);
    else if (!fixed) placeCells(end, cells, arranged);

    body.cells = arranged;
  });
};

/** Does for a copied cell what its template does for the others, and gives every cell the styles of its column. */
const showCell = (cell: StaticCell, { scroll }: StaticCellTable): void => {
  const { field, isText, styled, text } = cell;
  const element = cell.element as HTMLElement;

  if (text) {
    const classes = isText ? field.classes : field.renderedClasses;
    const value = isText ? String(cell.value) : '';
    const shownText = isText && !scroll ? ` ${value} ` : value;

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

      const nodes = new DocumentFragment();

      nodes.append(...(cell.view.rootNodes as Node[]));
      // Does nothing if a script overwrote the cell, just like Angular.
      cell.anchor?.before(nodes);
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
  const { body, content, table, templates } = source;
  const isNew = !body.cells.length;
  let planned = 0;

  arrangeCells(container, fields, source);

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
      const template = templates?.[field.span ? 4 : (isText ? 0 : 2) + (field.state.rowHeader ? 1 : 0)];

      untracked(() => {
        if (cell.element) table.scroll?.replaceCells();

        cell.clear();
        cell.view = container.createEmbeddedView(template as TemplateRef<unknown>, cell, body.isCopied ? undefined : index);
        cell.element = cell.view.rootNodes[0] as HTMLElement;
      });

      if (!isNew) placeCell(container, body.cells, index);
    }

    showCell(cell, table);

    if (cell.text && content) showContent(container, cell, content);
  }
};
