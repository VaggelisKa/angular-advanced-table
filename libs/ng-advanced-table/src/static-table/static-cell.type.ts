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
  /** Shows what the callback of the column returns instead of the plain value. */
  readonly text: boolean;
};

export type RowPlan = {
  readonly values: readonly PlannedValue[];
  readonly texts: ReadonlySet<Column<RowData>> | null;
  /** Set when every value can render as fixed text. `styled` tells whether any of its cells has styles. */
  readonly fixed: { readonly fields: StyledFields; readonly styled: boolean } | null;
  readonly immutable: boolean;
};

export type StaticField<TData extends RowData = RowData> = {
  readonly id: string;
  /** The place among the visible columns. */
  readonly index: number;
  /** The number of columns that a gap covers. */
  readonly span?: number;
  readonly column: Column<TData>;
  readonly testId: string;
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  readonly component: NatTableValueComponent | undefined;
  /** Renders a callback that the row hands each new record to. */
  readonly custom: boolean;
  /** The row has read the text of the callback already. */
  readonly text: boolean;
  readonly plain: boolean;
  readonly state: TableColumnRenderState;
  readonly classes: string;
  readonly renderedClasses: string;
  /** The cells need more than the column's classes and its colgroup width. */
  readonly styled: boolean;
  readonly style: Readonly<Record<string, string>> | null;
  readonly tone: ((context: CellContext<TData>) => NatTableCellTone | null) | undefined;
};
