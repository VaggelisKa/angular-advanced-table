import type { EmbeddedViewRef, TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone } from '../common/column-meta.type';
import type { Cell, Column, Row, Table } from '../common/table-features.type';
import type { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import type { PlainValue, StaticField } from './static-cell.type';
import { failedValue, readField, readStaticCell } from './static-cell.util';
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

  public update(row: Row<TData>, column: Column<TData>, rowIndex: number, value: unknown): void {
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
  readonly cellErrors: NatTableCellErrors;
  /** Reads fields without subscribing to the row model. */
  readonly untrackedFields: boolean;
};

/** One body cell and its view: text, or an element around a renderer. */
export class StaticCell<TData extends RowData = RowData> {
  public view?: EmbeddedViewRef<unknown>;
  /** The field that the element of this view was last styled for. */
  public styled?: StaticField<TData>;
  /** Whether the view renders text. */
  public isText = false;
  public text: PlainValue = '';
  /** Value for the column's `staticValueComponent`. */
  public value: unknown;
  /** The accessor of a projected template or value component threw. Leaves the cell blank. */
  public failed = false;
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
  public update(row: Row<TData>, rowIndex: number, source: StaticCellSource): boolean {
    const { body, cellErrors, untrackedFields } = source;
    const { field } = this;

    this.row = row;
    this.body = body;
    this.tone = null;
    this.failed = false;

    // The row hands these cells their record, so they need nothing from this pass.
    if (field.custom) return false;

    if ((field.component ?? field.template) && !field.tone) {
      this.readContent(rowIndex, source);

      return false;
    }

    const content = readStaticCell(row, field, untrackedFields, cellErrors);

    if (typeof content !== 'object') {
      this.text = content;

      return true;
    }

    this.tone = cellErrors.getCellTone(field.column, body.liveContext(content));
    this.readContent(rowIndex, source);

    return false;
  }

  /** Reads what a value component or a projected template shows. */
  private readContent(rowIndex: number, { cellErrors, untrackedFields }: StaticCellSource): void {
    const { field, row } = this;
    const { column, component, id, template } = field;

    if (!component && !template) return;

    const value = readField(row, id, !!component && untrackedFields, cellErrors);

    this.failed = value === failedValue;

    if (this.failed) return;

    this.value = value;

    if (!template) return;

    this.context ??= new StaticTemplateContext(row, column, this.table);
    this.context.update(row, column, rowIndex, value);
  }
}
