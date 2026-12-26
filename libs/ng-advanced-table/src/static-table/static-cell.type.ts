import type { TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone, NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column } from '../common/table-features.type';
import type { StyledFields } from './static-cell-style.util';

export type PlainValue = string | number | boolean | bigint;

export type PlannedValue = {
  readonly id: string;
  readonly column: Column<RowData>;
  /** Whether to show what the callback of the column returns instead of the plain value. */
  readonly text: boolean;
};

export type RowPlan = {
  /** Fields the table reads itself. Custom cells read their own row. */
  readonly values: readonly PlannedValue[];
  /** Columns that show the text of their callback. */
  readonly texts: ReadonlySet<Column<RowData>> | null;
  /** Set when every value can render as fixed text. `styled` tells whether any of its cells has styles. */
  readonly fixed: { readonly fields: StyledFields; readonly styled: boolean } | null;
  readonly immutable: boolean;
};

/** What a body column contributes to its cells. */
export type StaticField<TData extends RowData = RowData> = {
  readonly id: string;
  readonly column: Column<TData>;
  readonly testId: string;
  /** Projected `natTableCell` template, or `undefined` for the column definition's own cell. */
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  readonly component: NatTableValueComponent | undefined;
  /** Renders a callback that the row hands each new record to. */
  readonly custom: boolean;
  /** Primitive values render as text, with no cell renderer. */
  readonly plain: boolean;
  readonly state: TableColumnRenderState;
  readonly classes: string;
  readonly renderedClasses: string;
  /** Whether the cells need more than the column's classes and its colgroup width. */
  readonly styled: boolean;
  readonly style: Readonly<Record<string, string>> | null;
  readonly tone: ((context: CellContext<TData>) => NatTableCellTone | null | undefined) | undefined;
};
