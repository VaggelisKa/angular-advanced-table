import type { TemplateRef, ViewContainerRef } from '@angular/core';
import { untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import { placeCell, placeCells } from '../utils/cell-views.util';
import { styleCell } from './static-cell-style.util';
import type { RowPlan, StaticField } from './static-cell.type';
import { failedValue } from './static-cell.util';
import type { StaticCellSource, StaticCellTable, StaticRow } from './static-row-cell';
import { StaticCell } from './static-row-cell';

const drawnCells = new WeakMap<RowPlan, readonly Element[]>();

/** The cells that all rows with this plan copy, which is faster than letting Angular draw them in each row. */
export const drawCells = (template: TemplateRef<unknown>, row: Row, plan: RowPlan, values: readonly unknown[]): readonly Element[] => {
  const known = drawnCells.get(plan);

  if (known) return known;

  // Cells of text read nothing else of their row.
  const body: Pick<StaticRow, 'cells' | 'values'> = { values, cells: [] };

  untracked(() => {
    const view = template.createEmbeddedView({ $implicit: row, rowIndex: 0, body });

    view.detectChanges();
    view.destroy();
  });

  const cells = body.cells.map(({ element }) => element as Element);

  drawnCells.set(plan, cells);

  return cells;
};

/** Keeps the cells of columns that move. New ones only have an element if the row copies them. */
const arrangeCells = (container: ViewContainerRef, fields: readonly StaticField[], { body, drawn, table }: StaticCellSource): void => {
  let isArranged = fields.length === body.cells.length;

  // A loop, because this runs for every cell on each update.
  for (let index = 0; index < fields.length; index++) {
    const cell = body.cells[index];
    const field = fields[index];

    isArranged &&= cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader;
  }

  if (isArranged) return;

  untracked(() => {
    const unused = new Set(body.cells);
    const cells = fields.map((field, index) => {
      for (const cell of unused) {
        // A row header is another element.
        if (cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader) {
          unused.delete(cell);

          return cell;
        }
      }

      return new StaticCell(field, drawn?.[index]);
    });

    for (const cell of unused) cell.clear();

    // Hydration reads the cells in the order of their views. The server plays no animations.
    if (table.isServer) for (const { view } of cells) view && container.insert(view);
    else placeCells(container.element.nativeElement as ChildNode, body.cells, cells);

    body.cells = cells;
  });
};

/** Does for a copied cell what its template does for the others, and gives every cell the styles of its column. */
const showCell = (cell: StaticCell, { isGrid }: StaticCellTable): void => {
  const { field, isText, styled, text } = cell;
  const element = cell.element as HTMLElement;

  if (text) {
    const classes = isText ? field.classes : field.renderedClasses;
    const value = isText ? String(cell.value) : '';
    const shownText = isText && isGrid ? ` ${value} ` : value;

    if (shownText !== cell.shownText) {
      cell.shownText = shownText;
      text.data = shownText;
    }

    if (classes !== cell.shownClasses) {
      cell.shownClasses = classes;
      element.className = classes;
    }

    if (isGrid && field.index !== styled?.index) element.setAttribute('aria-colindex', `${field.index + 1}`);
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

    if (templates && (!cell.element || isSwitched)) {
      const template = templates[field.span ? 4 : (isText ? 0 : 2) + (field.state.rowHeader ? 1 : 0)];

      untracked(() => {
        if (cell.element) table.scroll?.replaceCells();

        cell.clear();
        // The views around a copied cell don't tell Angular where this one goes, but `placeCell` does.
        cell.view = container.createEmbeddedView(template, cell, isNew || body.cells.some(({ text }) => text) ? undefined : index);
        cell.element = cell.view.rootNodes[0] as HTMLElement;
      });

      if (!isNew) placeCell(container, body.cells, index);
    }

    showCell(cell, table);

    if (cell.text && content) showContent(container, cell, content);
  }
};
