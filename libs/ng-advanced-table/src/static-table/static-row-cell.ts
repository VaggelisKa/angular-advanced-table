import { isPlatformServer } from '@angular/common';
import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';
import { HostAttributeToken, PLATFORM_ID, TemplateRef, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone } from '../common/column-meta.type';
import type { Cell, Column, Row, Table } from '../common/table-features.type';
import { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import type { StaticField } from './static-cell.type';
import { failedValue, readField, readStaticCell } from './static-cell.util';
import type { StaticContents } from './static-contents';
import { NatStaticScroll } from './static-scroll.directive';

export type StaticRow = {
  /** A sub-header has none. */
  readonly row?: Row;
  readonly rowIndex: number;
  readonly contents: StaticContents;
  /** What the row read to find out whether it changed: the value of each field without a callback. */
  readonly values: readonly unknown[] | null;
  cells: StaticCell[];
  liveContext<T>(context: T): T;
};

/** Holds cells that are drawn without a record, for a later row to take or for all rows to copy. */
export type ReadyRow = Pick<StaticRow, 'cells'> & { readonly row?: undefined; readonly values?: StaticRow['values'] };

export type CellsContext = { body: ReadyRow | StaticRow };

export type RowCells = {
  readonly template: TemplateRef<CellsContext>;
  draw(container: ViewContainerRef, body: StaticRow): EmbeddedViewRef<unknown>;
  /** Keeps the cells of this many more rows ready. */
  prepare(count: number): void;
};

export type RowContent = RowCells | TemplateRef<unknown>;

export const drawContent = (content: RowContent, container: ViewContainerRef, body: StaticRow): EmbeddedViewRef<unknown> =>
  content instanceof TemplateRef ? container.createEmbeddedView(content, body) : content.draw(container, body);

/** Building the TanStack cell creates every cell in the row, so leave that until a template asks for it. */
class StaticTemplateContext<TData extends RowData> implements NatTableCellTemplateContext<TData> {
  public $implicit: unknown;
  public value: unknown;
  public rowIndex = 0;
  public readonly renderer = 'table';

  public constructor(
    public row: Row<TData>,
    public column: Column<TData>,
    public readonly table: Table<TData>
  ) {}

  public get cell(): Cell<TData, unknown> {
    return this.row.getAllCellsByColumnId()[this.column.id];
  }

  public update(row: Row<TData>, column: Column<TData>, rowIndex: number, value: unknown): void {
    this.row = row;
    this.column = column;
    this.rowIndex = rowIndex;
    this.value = value;
    this.$implicit = value;
  }
}

export class StaticCellTable {
  public readonly cellErrors = inject(NatTableCellErrors);
  public readonly isServer = isPlatformServer(inject(PLATFORM_ID));
  /** The text of a grid has spaces around it, and its cells have an `aria-colindex`. */
  public readonly isGrid = inject(new HostAttributeToken('isGrid'), { optional: true }) !== null;
  /** Unused in a grid, because its cells keep their elements. */
  public readonly scroll = inject(NatStaticScroll, { optional: true });
}

type StaticCellKinds =
  /** The cells to copy, for a row with nothing but text. */
  | { readonly drawn: readonly Element[]; readonly templates?: undefined }
  /** For text, text in a row header, content, content in a row header, and a gap. */
  | { readonly drawn?: undefined; readonly templates: readonly TemplateRef<unknown>[] };

export type StaticCellSource = StaticCellKinds & {
  readonly body: ReadyRow | StaticRow;
  readonly table: StaticCellTable;
  /** What a cell shows instead of text if it keeps its element. Without it, such a cell gets a new one. */
  readonly content?: TemplateRef<unknown>;
  /** Reads fields without subscribing to the row model. */
  readonly untrackedFields?: boolean;
};

export class StaticCell<TData extends RowData = RowData> {
  /** A copied cell only has one for content that it shows instead of text. */
  public view?: EmbeddedViewRef<unknown>;
  public element?: HTMLElement;
  /** Only a copied cell has it, because Angular does not update that one. */
  public text?: Text;
  /** Where Angular would show content, for a cell that was copied in a `NatGrid`. */
  public anchor?: Comment | null;
  public shownText?: string;
  public shownClasses?: string;
  /** The field that the element was last styled for. */
  public styled?: StaticField<TData>;
  public isText = false;
  public value: unknown = '';
  public failed = false;
  public tone: NatTableCellTone | null = null;
  public context?: StaticTemplateContext<TData>;
  public row?: Row<TData>;
  public body?: StaticRow;

  /** The cell is the context of its own view, which saves an object per cell. */
  public readonly $implicit = this;

  /** With a `drawn` cell of text, it starts as a copy of that one. */
  public constructor(
    public field: StaticField<TData>,
    drawn?: Element
  ) {
    if (!drawn) return;

    this.element = drawn.cloneNode(true) as HTMLElement;
    this.text = this.element.firstElementChild?.firstChild as Text;
    this.anchor = this.text.nextSibling as Comment | null;
    this.shownClasses = field.classes;
    this.styled = field;
    this.isText = true;
  }

  public clear(): void {
    const { element, text, view } = this;

    // An app's `ngOnDestroy` can throw here.
    this.view = undefined;
    this.element = undefined;
    this.text = undefined;
    this.styled = undefined;

    if (text) element?.remove();

    view?.destroy();
  }

  /** Reads the row in the caller's reactive context. Returns whether the cell now renders text. */
  public update(source: StaticCellSource): boolean {
    const {
      table: { cellErrors },
      untrackedFields = false
    } = source;
    const { body, field, row } = this;

    if (!body || !row) return field.plain;

    // The row hands these cells their record, so they need nothing from this pass.
    if (field.custom) return false;

    if ((field.component ?? field.template) && !field.tone) {
      this.readContent(row, body.rowIndex, source);

      return false;
    }

    const content = readStaticCell(row, field, untrackedFields, cellErrors);

    if (typeof content !== 'object') {
      this.value = content;

      return true;
    }

    this.tone = cellErrors.getCellTone(field.column, body.liveContext(content));
    this.readContent(row, body.rowIndex, source);

    return false;
  }

  private readContent(row: Row<TData>, rowIndex: number, { table: { cellErrors }, untrackedFields = false }: StaticCellSource): void {
    const { field } = this;
    const { column, component, id, template } = field;

    if (!component && !template) return;

    const value = readField(row, id, !!component && untrackedFields, cellErrors);

    this.failed = value === failedValue;

    if (this.failed) return;

    this.value = value;

    if (!template) return;

    this.context ??= new StaticTemplateContext(row, column, column.table);
    this.context.update(row, column, rowIndex, value);
  }
}
