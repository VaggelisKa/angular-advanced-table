import type { TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableCellTone, NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, Column } from '../common/table-features.type';

export type PlainValue = string | number | boolean | bigint;

export type PlannedValue = {
  readonly id: string;
  readonly column: Column<RowData>;
  /** Shows what the callback of the column returns instead of the plain value. */
  readonly text: boolean;
};

export type RowPlan = {
  /** `StaticField`s of the row's own record type. */
  readonly fields: readonly object[];
  readonly values: readonly PlannedValue[];
  readonly texts: ReadonlySet<Column<RowData>> | null;
  readonly immutable: boolean;
  /** Only for the rows of a `NatTable` that show nothing but text. */
  readonly fixed: { readonly leading: readonly unknown[] } | null;
  /** The cells that Angular drew for the rows to copy. */
  drawn?: readonly Element[];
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
