import type { EmbeddedViewRef, TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone } from '../common/column-meta.type';
import type { Cell, CellContext, Column, Row, Table } from '../common/table-features.type';
import { getCellTone } from '../utils/interaction.util';
import type { PlainValue, StaticField } from './static-cell.type';
import { readField, readStaticCell } from './static-cell.util';
import type { StaticContents } from './static-contents';

/** The row view around the cells. */
export type StaticRow = {
  readonly contents: StaticContents;
  liveContext<T>(context: T): T;
};

/**
 * Context of a projected `natTableCell` template. It stays with its cell and
 * takes over each new row. Building the TanStack cell creates every cell in the
 * row, so leave that until a template asks for it.
 */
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

  public update(row: Row<TData>, column: Column<TData>, rowIndex: number): void {
    // Read first. A getter that throws must not leave the context half updated.
    const value: unknown = row.getValue(column.id);

    this.row = row;
    this.column = column;
    this.rowIndex = rowIndex;
    this.value = value;
    this.$implicit = value;
  }
}

export type StaticCellKind = 'rendered' | 'renderedHeader' | 'text' | 'textHeader';

/** The templates of the cell elements. */
export type StaticCellTemplates = Readonly<Record<StaticCellKind, TemplateRef<unknown>>>;

/** What the cells need besides their own row and columns. */
export type StaticCellSource = {
  readonly body: StaticRow;
  readonly templates: StaticCellTemplates;
  /** Reads fields without subscribing to the row model. */
  readonly untrackedFields: boolean;
};

/** One body cell and its view: text, or an element around a renderer. */
export class StaticCell<TData extends RowData = RowData> {
  public view?: EmbeddedViewRef<unknown>;
  /** Whether the view renders text. */
  public isText = false;
  public text: PlainValue = '';
  /** Value for the column's `staticValueComponent`. */
  public value: unknown;
  public tone: NatTableCellTone | null = null;
  public context?: StaticTemplateContext<TData>;
  public row!: Row<TData>;
  public body!: StaticRow;

  public constructor(
    public field: StaticField<TData>,
    public readonly templates: StaticCellTemplates,
    private readonly table: Table<TData>
  ) {}

  public get classes(): string {
    return this.isText ? this.field.classes : this.field.renderedClasses;
  }

  /** Reads the row in the caller's reactive context. Returns whether the cell now renders text. */
  public update(row: Row<TData>, rowIndex: number, { body, untrackedFields }: StaticCellSource): boolean {
    const { field } = this;

    this.row = row;
    this.body = body;
    this.tone = null;

    // The row hands these cells their record, so they need nothing from this pass.
    if (field.custom) return false;

    if (field.component && !field.tone) {
      this.value = readField(row, field.id, untrackedFields);

      return false;
    }

    if (field.template && !field.tone) {
      this.updateContext(field.column, rowIndex);

      return false;
    }

    const content = readStaticCell(row, field.id, field.plain, untrackedFields);

    if (typeof content !== 'object') {
      this.text = content;

      return true;
    }

    this.updateRendered(body.liveContext(content), rowIndex, untrackedFields);

    return false;
  }

  private updateRendered(content: CellContext<TData>, rowIndex: number, untrackedFields: boolean): void {
    const { column, component, id, template } = this.field;

    this.tone = getCellTone(column, content);

    if (component) this.value = readField(this.row, id, untrackedFields);
    else if (template) this.updateContext(column, rowIndex);
  }

  private updateContext(column: Column<TData>, rowIndex: number): void {
    this.context ??= new StaticTemplateContext(this.row, column, this.table);
    this.context.update(this.row, column, rowIndex);
  }
}
